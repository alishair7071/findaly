import { randomUUID } from 'node:crypto';
import type { Competitor, Customer, Lead, Product, Source } from '../types.js';
import { domainOf, nameKey } from '../utils/text.js';

/** How strong each kind of evidence is. A company can pay more than one person in a forum. Fixed numbers, so the order can always be explained. */
const WEIGHT: Record<Source, number> = { hiring: 40, complaint: 25, competitor_customer: 30, web: 10 };
const EXTRA_SOURCE = 30;

const EACH_FIT_POINT = 5;

/** Without a website the founder has nobody to write to. */
const NO_WEBSITE = -20;

/** Evidence gives up to 70 points and fit up to 50. The total stops at 100. */
export function scoreOf({ sources, fit, kind, website }: Pick<Customer, 'sources' | 'fit' | 'kind' | 'website'>): number {
  if (sources.length === 0) return 0;
  const evidence = Math.max(...sources.map((source) => WEIGHT[source])) + (sources.length > 1 ? EXTRA_SOURCE : 0);
  const contact = kind === 'company' && !website ? NO_WEBSITE : 0;
  return Math.max(0, Math.min(100, evidence + (fit ?? 0) * EACH_FIT_POINT + contact));
}

function isSame(customer: Customer, lead: Lead): boolean {
  if (customer.kind !== lead.kind) return false;
  const a = nameKey(customer.name);
  const b = nameKey(lead.name);
  const samePage = customer.proofs.some((proof) => proof.url === lead.proof.url);
  // Two unnamed people are the same person only inside one thread.
  if (lead.name.startsWith('Someone ')) return a === b && samePage;
  if (a === b) return true;
  // "Provena" and "Provena AI" on one page are the same company.
  if (samePage && a.replace(/ai$/, '') === b.replace(/ai$/, '')) return true;
  const domain = domainOf(lead.website);
  return lead.kind === 'company' && domain !== null && domain === domainOf(customer.website);
}

/** Joins repeated leads, then marks the ones that can never be customers. No LLM involved. */
export function mergeLeads(
  leads: Lead[],
  product: Product,
  competitors: Competitor[],
  known: Customer[] = [],
): Customer[] {
  const customers = [...known];

  for (const lead of leads) {
    if (!nameKey(lead.name)) continue;
    const same = customers.find((customer) => isSame(customer, lead));
    if (!same) {
      customers.push({
        id: randomUUID(),
        kind: lead.kind,
        name: lead.name,
        website: lead.website,
        websiteGuess: lead.websiteGuess,
        about: lead.about,
        sources: [lead.proof.source],
        proofs: [lead.proof],
        status: 'candidate',
        rejectReason: null,
        fit: null,
        research: null,
        score: 0,
        rank: null,
        message: null,
      });
      continue;
    }
    same.website ??= lead.website;
    same.websiteGuess ??= lead.websiteGuess;
    same.about ??= lead.about;
    if (!same.sources.includes(lead.proof.source)) same.sources.push(lead.proof.source);
    if (!same.proofs.some((p) => p.url === lead.proof.url && p.source === lead.proof.source)) {
      same.proofs.push(lead.proof);
    }
  }

  const ownKey = nameKey(product.name);
  const ownDomain = domainOf(product.website);
  const existing = new Set(product.existingCustomers.map(nameKey));
  const rivalKeys = new Set(competitors.map((c) => nameKey(c.name)));
  const rivalDomains = new Set(competitors.map((c) => domainOf(c.website)));

  for (const customer of customers) {
    if (customer.status !== 'candidate') continue;
    const key = nameKey(customer.name);
    const domain = domainOf(customer.website ?? customer.websiteGuess);
    let reason: string | null = null;
    if (key === ownKey || (domain && domain === ownDomain)) reason = 'This is your own company';
    else if (existing.has(key)) reason = 'Already your customer';
    else if (rivalKeys.has(key) || (domain && rivalDomains.has(domain))) reason = 'This is a competitor';
    if (reason) {
      customer.status = 'rejected';
      customer.rejectReason = reason;
    }
  }
  return rank(customers);
}

/** Checked customers first, then unchecked ones, then rejected ones. Only checked ones get a rank. */
export function rank(customers: Customer[]): Customer[] {
  const order = { kept: 0, candidate: 1, rejected: 2 };
  for (const customer of customers) customer.score = scoreOf(customer);
  customers.sort(
    (a, b) => order[a.status] - order[b.status] || b.score - a.score || b.proofs.length - a.proofs.length,
  );
  let place = 0;
  for (const customer of customers) customer.rank = customer.status === 'kept' ? ++place : null;
  return customers;
}

/** When the founder removes a wrong competitor, evidence that came only from it no longer counts. */
export function withoutRemovedCompetitors(customers: Customer[], competitors: Competitor[]): Customer[] {
  const removed = new Set(competitors.filter((c) => c.removed).map((c) => c.name));
  if (removed.size === 0) return customers;
  const left = customers.flatMap((customer) => {
    const proofs = customer.proofs.filter((proof) => !proof.competitor || !removed.has(proof.competitor));
    if (proofs.length === 0) return [];
    const sources = [...new Set(proofs.map((proof) => proof.source))];
    return [{ ...customer, proofs, sources }];
  });
  return rank(left);
}
