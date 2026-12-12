import { z } from 'zod';
import { askInParts } from '../services/askInParts.js';
import type { Customer, LlmUsage, Product } from '../types.js';
import { safeWebsite } from '../utils/text.js';

/** Every reason the founder can see. The LLM picks a word, and code writes the sentence. */
const REASONS = {
  giant: 'Too big: a famous giant is very hard to sell to',
  same_product: 'Sells the same kind of product',
  recruiter: 'This job ad is for another company',
  unrelated: 'No clear need for this product',
  not_a_company: 'Not a real company name',
} as const;

const schema = z.object({
  answers: z.array(
    z.object({
      number: z.number().int(),
      verdict: z.enum(['possible', ...(Object.keys(REASONS) as (keyof typeof REASONS)[])]),
      fit: z.number().int().describe('0 to 10: how likely it is to need and buy this product'),
      website: z.string().nullable().describe('Official website if you know it, otherwise null'),
    }),
  ),
});

const PERSON_FIT = 6;

/** Removes the obvious mistakes before any credits are spent on research. */
export async function filterCustomers(customers: Customer[], product: Product, usage: LlmUsage): Promise<void> {
  const open = customers.filter((customer) => customer.status === 'candidate' && customer.fit === null);
  const { parts } = await askInParts({
    schema,
    items: open,
    format: describe,
    intro:
      `A founder sells ${product.name}: ${product.summary}\n` +
      `Best customers: ${product.customerTypes.map((type) => `${type.name} (${type.why})`).join('; ')}\n\n` +
      'Below are possible customers with the evidence found for each. Give one answer for every number.\n' +
      '- giant: a world-famous company, government or university, or one with more than about 5,000 employees.\n' +
      `- same_product: it sells what ${product.name} sells, or a tool for the same job.\n` +
      '- recruiter: only for job ads, when the job is at another company than the one named.\n' +
      '- unrelated: nothing suggests a need. Paying a competitor IS a need. Hiring people to build this kind of system IS a need.\n' +
      '- not_a_company: a product feature, an ordinary word, or a description that hides the real name, such as "Global Media Company" or "Top 3 bank". Usernames of people are fine.\n' +
      '- possible: everyone else. For a person, use possible only if they say that they or their team ' +
      'use such a tool or look for one, and want something better. An opinion about a tool or its maker is unrelated.\n' +
      'The best customers above are examples, not a limit. Other kinds of companies can need it too.\n\n',
    usage,
    maxItems: 60,
  });

  for (const { batch, answer } of parts) {
    for (const { number, verdict, fit, website } of answer.answers) {
      const customer = batch[number - 1];
      if (!customer) continue;
      customer.fit = Math.min(10, Math.max(0, fit));
      if (customer.kind === 'company') customer.websiteGuess ??= safeWebsite(website);
      // Hiring for the work or paying a competitor is real evidence. This quick look may then only remove giants and
      // names that are not companies. Everything else is decided after reading the company's website.
      const isStrong = customer.kind === 'company' && customer.sources.some((source) => source !== 'web');
      if (isStrong && verdict !== 'giant' && verdict !== 'not_a_company') {
        customer.fit = Math.max(5, customer.fit);
      } else if (verdict !== 'possible') {
        customer.status = 'rejected';
        customer.rejectReason = REASONS[verdict];
      } else if (customer.kind === 'person') {
        // People have no website to research. Their own words are the proof, so those must be clear.
        if (customer.fit >= PERSON_FIT) customer.status = 'kept';
        else {
          customer.status = 'rejected';
          customer.rejectReason = 'A complaint, but no clear sign that they would switch';
        }
      }
    }
  }
}

function describe(customer: Customer, index: number): string {
  const proofs = customer.proofs.slice(0, 2).map((proof) => {
    const from = proof.competitor && proof.source === 'competitor_customer' ? `customer of ${proof.competitor}` : proof.source;
    return `${from}: "${proof.quote.slice(0, 180)}"`;
  });
  return `${index + 1}. ${customer.name} (${customer.kind}) <web>${proofs.join(' / ')}</web>`;
}
