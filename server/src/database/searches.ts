import { rank } from '../pipeline/mergeLeads.js';
import type { Competitor, Customer, Details, Proof, Run, Step } from '../types.js';
import { check, db } from './client.js';
import { INTERRUPTED, isStuck } from './liveRuns.js';

export async function createSearch(run: Run): Promise<void> {
  const product = check(
    await db()
      .from('products')
      .upsert({ founder_id: run.founderId, website: run.website, details: run.details }, { onConflict: 'founder_id,website' })
      .select('id')
      .single(),
  );
  if (!product) throw new Error('The product could not be saved.');
  run.productId = product.id;
  check(
    await db().from('searches').insert({
      id: run.id,
      founder_id: run.founderId,
      product_id: run.productId,
      steps: run.steps,
      created_at: run.createdAt,
    }),
  );
}

/** The fit and the guessed website have no columns of their own. */
const researchOf = ({ research, fit, websiteGuess }: Customer) => ({ ...research, fit, websiteGuess });

export async function saveResults(run: Run): Promise<void> {
  if (run.product) {
    const { name, summary, customerTypes, existingCustomers } = run.product;
    check(
      await db()
        .from('products')
        .update({
          name,
          summary,
          customer_types: customerTypes,
          existing_customers: existingCustomers,
          updated_at: new Date().toISOString(),
        })
        .eq('id', run.productId),
    );
  }
  if (run.competitors.length) {
    check(
      await db()
        .from('competitors')
        .upsert(
          run.competitors.map((competitor) => ({
            id: competitor.id,
            search_id: run.id,
            founder_id: run.founderId,
            name: competitor.name,
            website: competitor.website,
            description: competitor.description,
            source_url: competitor.sourceUrl,
            removed: competitor.removed,
          })),
        ),
    );
  }
  if (run.customers.length) {
    check(
      await db()
        .from('customers')
        .upsert(
          run.customers.map((customer) => ({
            id: customer.id,
            search_id: run.id,
            founder_id: run.founderId,
            kind: customer.kind,
            name: customer.name,
            website: customer.website,
            sources: customer.sources,
            proofs: customer.proofs,
            status: customer.status,
            reject_reason: customer.rejectReason,
            research: researchOf(customer),
            score: customer.score,
            rank: customer.rank,
          })),
        ),
    );
  }
  check(
    await db()
      .from('searches')
      .update({
        status: run.status,
        plan: run.plan,
        steps: run.steps,
        notes: run.notes,
        usage: run.usage,
        error: run.error,
        finished_at: new Date().toISOString(),
      })
      .eq('id', run.id),
  );
}

export async function listSearches(founderId: string) {
  const rows = check(
    await db()
      .from('searches')
      .select('id, status, steps, error, created_at, products(name, website, details), competitors(name, removed), customers(proofs, messages(status))')
      .eq('founder_id', founderId)
      .is('deleted_at', null)
      .eq('customers.status', 'kept')
      .order('created_at', { ascending: false })
      .limit(50),
  );
  return (rows ?? []).map((row: Record<string, any>) => {
    const status = statusOf(row);
    // The same rule as on the results page: proof from a removed competitor does not count.
    const removed = new Set(row.competitors.flatMap((c: Record<string, any>) => (c.removed ? [c.name] : [])));
    const customers = row.customers.filter((customer: Record<string, any>) =>
      (customer.proofs as Proof[]).some((proof) => !proof.competitor || !removed.has(proof.competitor)),
    );
    const messages: string[] = customers.flatMap((customer: Record<string, any>) =>
      [customer.messages].flat().filter(Boolean).map((message) => message.status),
    );
    const count = (wanted: string) => messages.filter((message) => message === wanted).length;
    return {
      id: row.id as string,
      status,
      steps: status === 'running' ? (row.steps as Step[]) : [],
      error: (status === row.status ? row.error : INTERRUPTED) as string | null,
      createdAt: row.created_at as string,
      name: (row.products.name || row.products.details?.name || null) as string | null,
      website: row.products.website as string | null,
      details: row.products.details as Details | null,
      customers: customers.length as number,
      drafts: count('draft'),
      sent: count('sent'),
      replied: count('replied'),
    };
  });
}

/** Removes everything the search found. The row itself stays, so the daily limit still counts it. */
export async function deleteSearch(id: string, founderId: string): Promise<void> {
  check(await db().from('customers').delete().eq('search_id', id).eq('founder_id', founderId));
  check(await db().from('competitors').delete().eq('search_id', id).eq('founder_id', founderId));
  const changes = { deleted_at: new Date().toISOString(), plan: null, notes: [] };
  check(await db().from('searches').update(changes).eq('id', id).eq('founder_id', founderId));
}

/** The founder disagrees with Findaly about one customer. */
export async function saveDecision(customer: Customer, founderId: string): Promise<void> {
  const changes = { status: customer.status, reject_reason: customer.rejectReason };
  check(await db().from('customers').update(changes).eq('id', customer.id).eq('founder_id', founderId));
}

export async function saveResearch(customer: Customer, founderId: string): Promise<void> {
  check(await db().from('customers').update({ research: researchOf(customer) }).eq('id', customer.id).eq('founder_id', founderId));
}

const statusOf = (row: Record<string, any>): Run['status'] =>
  isStuck(row.status, row.created_at) ? 'failed' : row.status;

/** Loads a saved search. Always filtered by founder, because this client skips the row rules. */
export async function loadRun(id: string, founderId: string): Promise<Run | null> {
  const row = check(
    await db()
      .from('searches')
      .select('*, products(*), competitors(*), customers(*, messages(*))')
      .eq('id', id)
      .eq('founder_id', founderId)
      .is('deleted_at', null)
      .maybeSingle(),
  );
  if (!row) return null;

  const status = statusOf(row);
  const stuck = status !== row.status;
  const product = row.products;
  return {
    id: row.id,
    founderId,
    productId: row.product_id,
    website: product.website,
    details: product.details,
    status,
    steps: row.steps as Step[],
    product: product.name
      ? {
          name: product.name,
          website: product.website,
          summary: product.summary,
          category: '',
          customerTypes: product.customer_types,
          existingCustomers: product.existing_customers,
        }
      : null,
    plan: row.plan,
    competitors: row.competitors.map(
      (c: Record<string, any>): Competitor => ({
        id: c.id,
        name: c.name,
        website: c.website,
        description: c.description,
        sourceUrl: c.source_url,
        removed: c.removed,
      }),
    ),
    customers: rank(
      row.customers.map((c: Record<string, any>): Customer => {
        // The database allows one message per customer, so it may come back as one row or as a list.
        const [message] = [c.messages].flat().filter(Boolean);
        return {
          id: c.id,
          kind: c.kind,
          name: c.name,
          website: c.website,
          websiteGuess: c.research?.websiteGuess ?? null,
          sources: c.sources,
          proofs: c.proofs,
          status: c.status,
          rejectReason: c.reject_reason,
          fit: c.research?.fit ?? null,
          research: c.research?.what
            ? {
                what: c.research.what,
                why: c.research.why,
                quote: c.research.quote,
                email: c.research.email,
                emailUrl: c.research.emailUrl,
                phone: c.research.phone,
                linkedin: c.research.linkedin,
                x: c.research.x,
                emailSearched: c.research.emailSearched,
                contactUrl: c.research.contactUrl,
                contact: c.research.contact,
              }
            : null,
          score: c.score,
          rank: c.rank,
          message: message
            ? { kind: message.kind, status: message.status, to: message.to_email, subject: message.subject, body: message.body }
            : null,
        };
      }),
    ),
    notes: row.notes,
    usage: {
      web: row.usage.web ?? { credits: 0, searches: 0, scrapes: 0 },
      llm: row.usage.llm ?? { calls: 0, models: [] },
    },
    error: stuck ? INTERRUPTED : row.error,
    createdAt: row.created_at,
  };
}

export async function setCompetitorRemoved(id: string, founderId: string, removed: boolean): Promise<void> {
  check(await db().from('competitors').update({ removed }).eq('id', id).eq('founder_id', founderId));
}
