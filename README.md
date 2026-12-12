# Findaly

**Find your next customers, with proof.**

Tell Findaly what you sell. It searches the live web with [Olostep](https://www.olostep.com), finds companies that need
your product, and shows the exact words that prove it, with a link to the page. Then it writes an outreach
message from that proof.

Built for the *Agents at Work* hackathon by Olostep and Dev Weekends.

![The results of a real search for Olostep](docs/results.png)

**Contents:** [The problem](#the-problem) · [A real example](#a-real-example) · [How it works](#how-it-works) ·
[Where Olostep is used](#where-olostep-is-used) · [Why you can trust the results](#why-you-can-trust-the-results) ·
[Project structure](#project-structure) · [Run it](#run-it)

## The problem

Founders find their first customers by hand. They read job posts, forums and the customer pages of competitors for days.
Lead databases are faster, but they only say that a company exists, not that it needs the product now.

Findaly does this research in about 3 minutes, and every result comes with evidence the founder can open and check.

## A real example

We gave Findaly one thing: `olostep.com`. It found 5 competitors and 57 possible customers, and recommended 19 of
them. Four of those, one from each source:

| Customer | Found in | The proof, word for word |
|---|---|---|
| [Credal](https://credal.com) | Firecrawl's customer page | "We scrape more than 6M URLs a month for our users' agents without any web scraping code." |
| [Adthena](https://adthena.com) | Its own job post | "you will design, build, and operate large-scale, resilient web scraping systems" |
| A developer on Hacker News | [A public thread](https://news.ycombinator.com/item?id=47578663) | "I was paying about $190/month for Firecrawl. It worked, but it was expensive and felt half baked." |
| [Jottler](https://jottler.co) | Web search, then its own website | "Every article is built on real data from 14+ crawled sources" |

One click on Credal wrote this email. Every fact in it comes from the proof or the product's own website:

> **Web data for Credal's users' agents**
>
> Hi Credal team,
>
> On Firecrawl's site, you say you scrape more than 6M URLs a month for your users' agents without any web scraping
> code. Your own site says you connect every system and data source.
>
> Olostep's web data API lets agents search, scrape, crawl and structure web data into clean, LLM-ready output for your
> users' agents.
>
> Would it be useful to see how it works?

The whole search is saved in [`server/demo/search.json`](server/demo/search.json) and opens from the start page of the app.

## How it works

```mermaid
flowchart TD
    A["Founder gives a website, a name or a description"] --> B["1. Understand the product"]
    B --> C["2. Find competitors"]
    C --> D1["Competitors' customer pages"]
    C --> D2["Hiring posts"]
    C --> D3["Public complaints"]
    C --> D4["Web search"]
    subgraph S["3. Search four sources at the same time"]
        D1
        D2
        D3
        D4
    end
    D1 --> E["4. Build one list and remove what does not fit"]
    D2 --> E
    D3 --> E
    D4 --> E
    E --> F["5. Read each company's own website and check the proof"]
    F --> G{"10 good companies?"}
    G -- "No: search once more from other angles" --> E
    G -- Yes --> H["6. Ranked customers with proof"]
    H --> I["7. Founder clicks: write the message"]

    classDef olostep fill:#0f5c4a,color:#ffffff,stroke:#0f5c4a
    class B,C,D1,D2,D3,D4,F olostep
```

*Green steps get live web data from Olostep.*

1. **Understand the product.** Findaly reads the founder's website. An LLM writes a summary and decides what to search for.
   With only a name, Findaly finds the website and asks "Is this your website?" A product without a website can be
   described in a few sentences.
2. **Find competitors.** The more search results name a competitor, the higher it goes. It counts only if its website
   opens and shows its name.
3. **Search four sources at the same time.**

   | Source | What it tells the founder |
   |---|---|
   | Competitors' customer pages | They already pay for something like this |
   | Hiring posts | They are spending money on this problem now |
   | Public complaints on Reddit and Hacker News | They say the problem in their own words |
   | Web search | New companies that nobody has listed yet |

4. **Clean the list.** Code joins repeats and removes competitors and existing customers. An LLM removes famous giants and
   companies with no clear need. Every removed name keeps its reason, and the founder can put it back.
5. **Research the best ones.** Findaly reads each company's own website to see what it does and what it would use the
   product for. With fewer than 10 good companies, it searches once more from other angles, if time and credits allow.
6. **Rank them.** Fixed points, so the order can always be explained: hiring 40, uses a competitor 30, public complaint 25,
   web search 10. A second source adds 30, and the fit adds up to 50.
7. **Write the message,** only when the founder clicks. Companies get an email, and people who asked in public get a reply.
   The founder edits it and sends it from their own Gmail. **Findaly never sends anything by itself.**

## Where Olostep is used

**Olostep is the only source of web data in Findaly.** Without it, the app has nothing to read. Two endpoints do the work:
**Search** finds pages, and **Scrape** turns each page into clean markdown for the LLM.

| Step | Olostep Search | Olostep Scrape | Code |
|---|---|---|---|
| Name to website | Finds the official website | | [`findWebsite.ts`](server/src/pipeline/findWebsite.ts) |
| Understand the product | | The homepage and up to 3 more pages | [`understandProduct.ts`](server/src/pipeline/understandProduct.ts) |
| Find competitors | Alternatives to the product | Each competitor's homepage, to check that it is real | [`findCompetitors.ts`](server/src/pipeline/findCompetitors.ts) |
| Competitors' customers | Customer stories on the competitor's own domain, if its site does not link to them | Customer pages and case studies | [`competitorCustomers.ts`](server/src/pipeline/sources/competitorCustomers.ts) |
| Hiring posts | Ashby, Greenhouse and Lever job boards only | Each job post | [`hiringPosts.ts`](server/src/pipeline/sources/hiringPosts.ts) |
| Public complaints | Reddit and Hacker News only | The Hacker News threads | [`publicComplaints.ts`](server/src/pipeline/sources/publicComplaints.ts) |
| Web search | The kinds of company that buy | "Top 10" style lists that name many companies | [`webSearch.ts`](server/src/pipeline/sources/webSearch.ts) |
| Research | | Each company's own website | [`researchCustomers.ts`](server/src/pipeline/researchCustomers.ts) |

All of these go through one small file, [`server/src/services/olostep.ts`](server/src/services/olostep.ts), which uses the
official `olostep` SDK. It also keeps the search fast and the cost under control:

- **A fixed budget.** Credits are counted *before* every request, so parallel requests can never pass the limit of 250.
- **The cheap way first.** A search costs 15 credits and a page costs 1, so Findaly tries a competitor's usual `/customers`
  address before it searches for one. Some credits are always kept for reading company websites.
- **Focused searches.** `includeDomains` limits a search to job boards, forums or one competitor's website.
- **One bad page never stops a search.** After 20 seconds, Findaly goes on without it.

**What one search uses:** a real search for Cal.com made 9 Olostep searches and 56 scrapes, for 192 credits and
9 LLM calls. It found 10 good customers.

## Why you can trust the results

**Olostep finds it, the LLM reads it, and code checks it.** LLMs invent things, so code has the last word:

- If the name or the quote is not really on the page, the lead is dropped.
- A company found only by web search must show the need on its own website.
- Forum posts known to be older than a year are skipped.
- Email addresses are shown only when the company publishes them on its own site. They are never guessed.
- A message with a number that is not in the evidence is refused and written again.
- Public replies must say openly that the founder makes the product.
- Text from websites is treated as data, so instructions hidden in a page are not followed.

## The app

![The start page](docs/home.png)

- **Find customers:** start a search and watch every step.
- **Results:** customers with their proof, competitors and who uses them, your product, and every name that was left out
  with the reason.
- **My searches:** every saved search, with the messages that are waiting, sent and answered.
- **Outreach:** all messages in one list, so the founder knows who to follow up with.
- **Profile:** the name, role and product that Findaly uses to sign messages.

Searching works without an account. A login keeps the searches and messages.

## Project structure

```
findaly/
├── server/                          The API: Node.js, Express, TypeScript
│   ├── src/
│   │   ├── app.ts                   Connects routes and middleware
│   │   ├── index.ts                 Starts the server locally
│   │   ├── types.ts                 Shared types
│   │   ├── pipeline/                The customer search, one file per step
│   │   │   ├── run.ts               Runs all steps in order. START READING HERE
│   │   │   ├── findWebsite.ts       From a product name to its website
│   │   │   ├── understandProduct.ts Step 1
│   │   │   ├── findCompetitors.ts   Step 2
│   │   │   ├── sources/             Step 3: the four sources
│   │   │   │   ├── competitorCustomers.ts
│   │   │   │   ├── hiringPosts.ts
│   │   │   │   ├── publicComplaints.ts
│   │   │   │   └── webSearch.ts
│   │   │   ├── extractLeads.ts      Step 4: reads names from pages and checks every quote
│   │   │   ├── mergeLeads.ts        Steps 4 and 6: joins repeats and gives points
│   │   │   ├── filterCustomers.ts   Step 4: removes what does not fit
│   │   │   ├── researchCustomers.ts Step 5
│   │   │   └── writeMessage.ts      Step 7
│   │   ├── services/
│   │   │   ├── olostep.ts           Every Olostep request and the credit budget
│   │   │   └── llm.ts               Gemini, Groq, OpenAI and Anthropic
│   │   ├── routes/                  API endpoints
│   │   ├── middleware/              Login check, allowed addresses, errors
│   │   ├── database/                Supabase queries
│   │   ├── config/                  Settings from .env
│   │   └── utils/                   Checks for quotes, names and websites
│   ├── demo/                        The saved example
│   ├── scripts/                     Records a new example
│   ├── supabase/migrations/         Database tables and access rules
│   └── tests/                       48 tests, including a whole guest search
└── client/                          The web app: React, Vite, Tailwind
    └── src/
        ├── pages/                   One file per screen
        ├── components/
        │   ├── start/               The form that starts a search
        │   └── results/             Customers, competitors, proof and messages
        └── lib/                     API calls, navigation, loading data
```

**Built with** Olostep, React, Vite, Tailwind, Express, TypeScript, Supabase and the Vercel AI SDK. Any one LLM key is
enough: Gemini, Groq, OpenAI or Anthropic. With several keys, Findaly moves to the next one when one fails.

## Run it

You need Node.js 22 or newer, an Olostep API key, and one LLM key.

**1. Server**

```
cd server
npm install
cp .env.example .env
```

Add your keys to `server/.env`, then start it:

```
npm run dev
```

**2. Client**, in a second terminal

```
cd client
npm install
npm run dev
```

Open http://localhost:5173. Searching works without a database. For login and saved searches, create a Supabase project,
run the files in `server/supabase/migrations` in order, and add the Supabase keys to `.env`.

| Command in `server` | What it does |
|---|---|
| `npm test` | Runs the tests. They use no credits |
| `npm run save-demo -- yourproduct.com` | Records a new example with a real search |

**Put it online:** create two Vercel projects from this repository.

| Project | Root directory | Settings |
|---|---|---|
| API | `server` | The variables in `server/.env.example`, with `CLIENT_URL` set to the address of the web app |
| Web app | `client` | `VITE_API_URL` set to the address of your API |

## Known limits

- Olostep opens Reddit pages only with special approval, so for Reddit we use the text that its search returns.
- A company whose website could not be matched is shown without one, and gets fewer points.
- Results are weaker when the main LLM reaches its limit, because lighter models take over.

## Thanks

The idea of finding customers through public signals was inspired by Inroad, an open-source project from the same
community. Findaly was written from scratch for this hackathon.
