export type Source = 'competitor_customer' | 'hiring' | 'complaint' | 'web';

export interface Proof {
  source: Source;
  url: string;
  quote: string;
  competitor: string | null;
  /** The day it was posted, when the page or job board says it. */
  date?: string | null;
}

export interface Customer {
  id: string;
  kind: 'company' | 'person';
  name: string;
  website: string | null;
  sources: Source[];
  proofs: Proof[];
  status: 'candidate' | 'kept' | 'rejected';
  rejectReason: string | null;
  research: {
    what: string;
    why: string;
    quote: string | null;
    email: string | null;
    emailUrl?: string | null;
    phone?: string | null;
    linkedin?: string | null;
    x?: string | null;
    emailSearched?: boolean;
    contactUrl?: string | null;
    contact?: { name: string; role: string; url: string; linkedin?: string | null } | null;
  } | null;
  rank: number | null;
  message: Message | null;
}

export type MessageStatus = 'draft' | 'sent' | 'replied';

export interface Message {
  kind: 'email' | 'reply' | 'linkedin';
  status: MessageStatus;
  to: string | null;
  subject: string;
  body: string;
}

export interface Competitor {
  id: string;
  name: string;
  website: string;
  description: string;
  sourceUrl: string | null;
  removed: boolean;
}

export interface Step {
  key: string;
  label: string;
  status: 'waiting' | 'running' | 'done' | 'failed';
  detail: string;
}

/** What the founder wrote about a product that has no website. */
export interface Details {
  name: string;
  description: string;
  place: string;
}

/** A search starts from a website or from a description. */
export type Start = { website: string } | { details: Details };

/** A website that may belong to the name the founder typed. */
export interface WebsiteOption {
  website: string;
  title: string;
  description: string;
}

export interface Run {
  id: string;
  /** Null when the founder described the product. Then `details` is there. */
  website: string | null;
  details?: Details | null;
  saved: boolean;
  /** The shared example. It can be read and tried, but not changed. */
  demo: boolean;
  status: 'running' | 'done' | 'failed';
  steps: Step[];
  product: {
    name: string;
    summary: string;
    customerTypes: { name: string; why: string }[];
    existingCustomers: string[];
  } | null;
  competitors: Competitor[];
  customers: Customer[];
  error: string | null;
  createdAt: string;
}

/** One search as a card shows it. */
export interface SearchSummary {
  id: string;
  status: Run['status'];
  /** Only while it is running. */
  steps: Step[];
  createdAt: string;
  name: string | null;
  website: string | null;
  details: Details | null;
  error: string | null;
  /** True when it was run without login. It disappears after one day. */
  guest?: boolean;
  customers: number;
  drafts: number;
  sent: number;
  replied: number;
}

export interface SavedMessage {
  kind: Message['kind'];
  status: MessageStatus;
  subject: string;
  body: string;
  customerId: string;
  customer: string;
  searchId: string;
  product: string;
}

export interface Profile {
  email: string | null;
  name: string;
  company: string;
  role: string;
  website: string;
  searches: { used: number; limit: number };
}
