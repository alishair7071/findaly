export type Source = 'competitor_customer' | 'hiring' | 'complaint' | 'web';

/** What the founder wrote about a product that has no website. */
export interface Details {
  name: string;
  description: string;
  /** Where it is sold. Empty when it can be sold anywhere. */
  place: string;
}

/** A search starts from a website or from the founder's own description. One of the two is always there. */
export interface Start {
  website: string | null;
  details: Details | null;
}

export interface Product {
  name: string;
  /** Null when the founder described it. */
  website: string | null;
  summary: string;
  category: string;
  customerTypes: { name: string; why: string }[];
  existingCustomers: string[];
}

/** Search phrases written once, so later steps need no extra LLM call. */
export interface SearchPlan {
  competitorNames: string[];
  competitorQueries: string[];
  customerQueries: string[];
  backupQueries: string[];
  /** Empty when nobody hires people for this, for example for soap. */
  hiringTerm: string;
  jobQuery: string;
  problem: string;
}

export interface Competitor {
  id: string;
  name: string;
  website: string;
  description: string;
  sourceUrl: string | null;
  removed: boolean;
}

/** A piece of evidence. `quote` is always copied word for word from `url`. */
export interface Proof {
  source: Source;
  url: string;
  quote: string;
  competitor: string | null;
  /** The day it was posted, such as "2026-12-09". Missing when the page does not say it. */
  date?: string | null;
}

export interface Lead {
  kind: 'company' | 'person';
  name: string;
  /** Seen on a real page. */
  website: string | null;
  /** Suggested by the LLM and not checked yet. */
  websiteGuess: string | null;
  /** What the page says about the company, to tell it from others with the same name. */
  about?: string;
  proof: Proof;
}

/** What we learned from the company's own website. `quote` is copied word for word from it. */
export interface Research {
  what: string;
  why: string;
  quote: string | null;
  /** Only an address the company publishes itself. Never guessed. */
  email: string | null;
  /** Pages of its website that may name its people and say how to reach them. */
  /** The page that shows the email. */
  emailUrl?: string | null;
  phone?: string | null;
  linkedin?: string | null;
  x?: string | null;
  /** The founder already paid for a search for the email, so it is not repeated. */
  emailSearched?: boolean;
  teamUrl?: string | null;
  /** Other pages that often show an email, such as privacy or support. */
  infoUrls?: string[];
  contactUrl?: string | null;
  contact?: Contact | null;
}

/** Whom to write to. The name and role are copied from `url`, a page of the company itself. */
export interface Contact {
  name: string;
  role: string;
  url: string;
  linkedin?: string | null;
}

export interface Customer {
  id: string;
  kind: 'company' | 'person';
  name: string;
  website: string | null;
  websiteGuess: string | null;
  about?: string;
  sources: Source[];
  proofs: Proof[];
  status: 'candidate' | 'kept' | 'rejected';
  rejectReason: string | null;
  /** 0 to 10, or null when nobody has judged it yet. */
  fit: number | null;
  research: Research | null;
  score: number;
  rank: number | null;
  message: Message | null;
}

export type MessageStatus = 'draft' | 'sent' | 'replied';

/** Outreach written on request. `to` is only an address the company publishes, or one the founder typed. */
export interface Message {
  kind: 'email' | 'reply' | 'linkedin';
  /** Set by the founder, because Findaly never sends anything. */
  status: MessageStatus;
  to: string | null;
  subject: string;
  body: string;
}

/** A page or search result that may name customers. */
export interface Item {
  source: Source;
  url: string;
  title: string;
  text: string;
  competitor: string | null;
  date?: string | null;
  /** Links on the page. A list of companies often links to each company's own website. */
  links?: { text: string; url: string }[];
}

/** A competitor together with the text of its homepage. */
export interface FoundCompetitor {
  competitor: Competitor;
  home: string;
}

/** What one source returns: leads found by code, and pages the LLM still has to read. */
export interface SourceResult {
  leads: Lead[];
  items: Item[];
}

export interface SearchHit {
  url: string;
  title: string;
  description: string;
}

export interface WebUsage {
  credits: number;
  searches: number;
  scrapes: number;
}

export interface LlmUsage {
  calls: number;
  models: string[];
}

/** One whole search, from the product to the customer list. */
export interface Run extends Start {
  id: string;
  founderId: string | null;
  productId: string | null;
  status: 'running' | 'done' | 'failed';
  steps: Step[];
  product: Product | null;
  plan: SearchPlan | null;
  competitors: Competitor[];
  customers: Customer[];
  notes: string[];
  usage: { web: WebUsage; llm: LlmUsage };
  error: string | null;
  createdAt: string;
}

export type StepStatus = 'waiting' | 'running' | 'done' | 'failed';

export interface Step {
  key: string;
  label: string;
  status: StepStatus;
  detail: string;
}
