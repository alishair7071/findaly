import { z } from 'zod';
import { ask } from '../services/llm.js';
import type { Customer, LlmUsage, Message, Product } from '../types.js';

const schema = z.object({
  subject: z.string().describe('Under 8 words, specific to them, no clickbait. Empty for a reply or a LinkedIn note'),
  body: z.string().describe('The message only: no greeting, no name at the end, no placeholders'),
});

/** Hidden advertising in a public thread is dishonest, and gets founders banned. */
const OPEN_ABOUT_IT = /\b(?:I|we)(?:['’]m|['’]re| am| are)?\s+(?:the\s+founder|build|built|building|work|made|make)/i;

/** The longest note LinkedIn accepts with an invitation. */
const NOTE_LENGTH = 300;

/** Who signs the message. Guests have no profile, so they fill in their own name. */
export interface Sender {
  name: string;
  role: string;
}

/**
 * Writes one message when the founder asks for it. Nothing is ever sent by Findaly.
 * Companies get an email, or a short note for LinkedIn. People who asked in public get a reply for that thread.
 */
export async function writeMessage(
  customer: Customer,
  product: Product,
  sender: Sender | null,
  previous: string | null,
  usage: LlmUsage,
  forLinkedin = false,
): Promise<Message> {
  const isReply = customer.kind === 'person';
  const kind = isReply ? 'reply' : forLinkedin ? 'linkedin' : 'email';
  const hello = `Hi ${firstName(customer) ?? `${customer.name} team`},`;
  const facts = factsFor(customer, product);
  const prompt =
    `${{ reply: 'Write a public reply to this person in the thread.', linkedin: 'Write a short LinkedIn note to this person.', email: 'Write a first email to this company.' }[kind]} ` +
    `It comes from the founder of ${product.name}.\n\n${facts}\n\n` +
    'Rules:\n' +
    (isReply
      ? '- Answer their problem first, then say "I\'m building ' +
        `${product.name}" and how it could help with exactly that.\n- At most 60 words.\n`
      : kind === 'linkedin'
      ? '- Name one specific thing their company does, then say in a few words what ' +
        `${product.name} could do for it. End with one small question.\n- At most 35 words and 220 characters, in one paragraph.\n`
      : '- Start with one specific thing they do, and where you read it.\n' +
        `- Then say in one sentence what ${product.name} would do for exactly that.\n` +
        '- End with one small, easy question.\n- At most 90 words, in 3 short paragraphs with an empty line between them.\n') +
    '- Write like one person to another: plain words, no buzzwords, no praise, no "I hope this finds you well".\n' +
    '- Use only the facts above. Never invent a feature, price, number, customer or meeting.\n' +
    '- Never say or hint that they are unhappy or want to switch, unless their own words say so.\n' +
    (previous ? `\nWrite a clearly different version from this one:\n<web>${previous.slice(0, 1500)}</web>\n` : '');

  // Code checks the result. One more try is allowed, then the founder is told.
  let problem = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = await ask(schema, () => prompt + problem, usage);
    const body = answer.body.replace(/\s*—\s*/g, ', ').trim();
    const note = `${hello} ${body}`;
    const subject = kind !== 'email' ? '' : answer.subject.replace(/\s*—\s*/g, ', ').trim();
    const wrong =
      findProblem(`${subject}\n${body}`, facts) ??
      (isReply && !OPEN_ABOUT_IT.test(body) ? `it must say openly "I'm building ${product.name}"` : null) ??
      (kind === 'linkedin' && note.length > NOTE_LENGTH ? `it was ${note.length} characters long, and LinkedIn allows ${NOTE_LENGTH}` : null);
    if (!wrong) {
      return {
        kind,
        status: 'draft',
        to: kind !== 'email' ? null : (customer.research?.email ?? null),
        subject,
        body: kind === 'reply' ? body : kind === 'linkedin' ? note : `${hello}\n\n${body}\n\n${signature(sender, product)}`,
      };
    }
    problem = `\nYour last try was refused: ${wrong}. Write it again and fix that.`;
  }
  throw new Error('The message contained facts we could not check, so it was not shown. Please try again.');
}

/** The email goes to a real person when we know one. */
const firstName = ({ research }: Customer) => research?.contact?.name.split(/\s+/)[0] ?? null;

function factsFor(customer: Customer, product: Product): string {
  const proofs = customer.proofs
    .slice(0, 3)
    .map((proof) => {
      const where =
        proof.source === 'competitor_customer' && proof.competitor
          ? `on the website of ${proof.competitor}, which they use`
          : { competitor_customer: 'on a customer page', hiring: 'in their job post', complaint: 'in a public thread', web: 'on the web' }[proof.source];
      return `- ${where}: "${proof.quote}"`;
    })
    .join('\n');
  const { research } = customer;
  return (
    `The product: ${product.name}. ${product.summary}\n` +
    `They are: ${customer.name}${research ? `. ${research.what}` : ''}\n` +
    (research?.contact ? `The email goes to: ${research.contact.name}, ${research.contact.role}\n` : '') +
    (research ? `Why the product fits: ${research.why}\n` : '') +
    `<web>\n${proofs}${research?.quote ? `\n- on their own website: "${research.quote}"` : ''}\n</web>`
  );
}

/** An invented number or an empty placeholder is easy to miss and embarrassing to send. */
export function findProblem(message: string, facts: string): string | null {
  const placeholder = message.match(/\[[^\]]+\]|\{[^}]+\}|<[^>]+>/)?.[0];
  if (placeholder) return `it contains the placeholder ${placeholder}`;
  const numbers = (text: string): string[] => text.match(/\d+(?:[.,]\d+)*/g) ?? [];
  const known = new Set(numbers(facts));
  const invented = numbers(message).find((number) => !known.has(number));
  return invented ? `the number ${invented} is not in the facts` : null;
}

function signature(sender: Sender | null, product: Product): string {
  const role = sender?.role ? `${sender.role}, ${product.name}` : product.name;
  return ['Best,', sender?.name || 'Your name', role, product.website].filter(Boolean).join('\n');
}
