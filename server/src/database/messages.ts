import type { Message, MessageStatus, Run } from '../types.js';
import { check, db } from './client.js';

/** Keeps one message per customer. A newer one replaces it. */
export async function saveMessage(customerId: string, founderId: string, message: Message): Promise<void> {
  const row = {
    customer_id: customerId,
    founder_id: founderId,
    kind: message.kind,
    status: message.status,
    to_email: message.to,
    subject: message.subject,
    body: message.body,
    updated_at: new Date().toISOString(),
  };
  check(await db().from('messages').upsert(row, { onConflict: 'customer_id' }));
}

/** Saves only the founder's edits, so a status set at the same moment is never overwritten. */
export async function saveText(customerId: string, founderId: string, { to, subject, body }: Message): Promise<void> {
  check(
    await db()
      .from('messages')
      .update({ to_email: to, subject, body, updated_at: new Date().toISOString() })
      .eq('customer_id', customerId)
      .eq('founder_id', founderId),
  );
}

export async function saveStatus(customerId: string, founderId: string, status: MessageStatus): Promise<void> {
  check(await db().from('messages').update({ status }).eq('customer_id', customerId).eq('founder_id', founderId));
}

/** When a guest saves a search, the messages written before the login are kept too. */
export async function saveAllMessages(run: Run): Promise<void> {
  for (const { id, message } of run.customers) {
    if (message && run.founderId) await saveMessage(id, run.founderId, message);
  }
}

/** Every message of a founder, newest first, with the customer and the product it is for. */
export async function listMessages(founderId: string) {
  const rows = check(
    await db()
      .from('messages')
      .select('kind, status, subject, body, customers!inner(id, name, search_id, searches!inner(products!inner(name)))')
      .eq('founder_id', founderId)
      .order('updated_at', { ascending: false })
      .limit(200),
  );
  return (rows ?? []).map((row: Record<string, any>) => ({
    kind: row.kind,
    status: row.status,
    subject: row.subject,
    body: row.body,
    customerId: row.customers.id,
    customer: row.customers.name,
    searchId: row.customers.search_id,
    product: row.customers.searches.products.name,
  }));
}
