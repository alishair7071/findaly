# Findaly

**Find your next customers, with proof.**

Tell Findaly what you sell. It searches the live web with [Olostep](https://www.olostep.com), finds companies that need
your product, and shows the exact words that prove it, with a link to the page. Then it finds the right person to contact
and writes an outreach message from that proof.

**Try it live: [findaly-app.vercel.app](https://findaly-app.vercel.app)**. No login needed. A search takes about 3 minutes, or you can
[open a finished example](https://findaly-app.vercel.app/s/demo) right away.

Built for the *Agents at Work* hackathon by Olostep and Dev Weekends.

[![Watch the demo: Findaly finds 20 customers for Olostep](docs/demo.png)](https://x.com/ali_shair_swe/status/2131867280711843931)

**Watch the demo (2 min):** [on X](https://x.com/ali_shair_swe/status/2131867280711843931) or [download the video](https://github.com/alishair7071/findaly/raw/main/docs/demo.mp4). It shows a real search, from the website to the
outreach email.

**Contents:** [The problem](#the-problem) · [A real example](#a-real-example) · [How it works](#how-it-works) ·
[Where Olostep is used](#where-olostep-is-used) · [Why you can trust the results](#why-you-can-trust-the-results) ·
[Project structure](#project-structure) · [Run it](#run-it)

## The problem

Founders find their first customers by hand. They read job posts, forums and the customer pages of competitors for days.
Lead databases are faster, but they only say that a company exists, not that it needs the product now.

Findaly does this research in about 3 minutes, and every result comes with evidence the founder can open and check.

## A real example

![The results of a real search for Olostep](docs/results.png)

We gave Findaly one thing: `olostep.com`. It found 5 competitors and 61 possible customers, and recommended 23 of
them. For 16 of those it also matched the website, and all 16 can be contacted: 11 publish an email, and for 9 it names the
right person. Four of the 23, one from each source:

| Customer | Found in | The proof, word for word |
|---|---|---|
| [Credal](https://credal.ai) | Firecrawl's customer page | "We scrape more than 6M URLs a month for our users' agents without any web scraping code." |
| [Nascent](https://nascentmarkets.xyz) | [Its own job post](https://jobs.ashbyhq.com/nascent/08f07bcf-1646-4c87-830d-6d2f1f4cd615) | "building and operating the web scraping and data acquisition infrastructure that runs 24/7" |
| A developer on Hacker News | [A public thread](https://news.ycombinator.com/item?id=47578663) | "I was paying about $190/month for Firecrawl. It worked, but it was expensive and felt half baked." |
| [Jottler](https://jottler.co) | Web search, then its own website | "Every article is built on real data from 14+ crawled sources" |

Findaly found that Credal's CEO is Ravin Thambapillai, on [its team page](https://credal.ai/team). One click then wrote this
email from the proof:

> **Scraping 6M URLs a month for agents**
>
> Hi Ravin,
>
> On Firecrawl's site, you say Credal scrapes more than 6M URLs a month for users' agents without any web scraping code.
>
> Olostep is a web data API that lets AI agents search, scrape, crawl and structure data from the web, and it is built for
> clean, LLM-ready data at that scale.
>
> Would it be worth a short look at how it could fit your agents?

The whole search is saved in [`server/demo/search.json`](server/demo/search.json) and opens from the start page of the app.

## How it works

![The main steps of a search. Green steps get live web data from Olostep](docs/how-it-works.png)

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
   product for. Some places are always kept for the small, new companies that only the web search finds. With fewer than 10
   good companies, it searches once more from other angles, if time and credits allow.
6. **Rank them.** Fixed points, so the order can always be explained: hiring 40, uses a competitor 30, public complaint 25,
   web search 10. A second source adds 30, and the fit adds up to 50.
7. **Find who to contact.** Findaly reads the company's team and contact pages for the right person, their role, a published
   email, a phone number, LinkedIn and X. If the website names nobody, Olostep searches for the founder. Names and emails link
   to the page they came from. A **Find email** button runs one more Olostep search when a company hides its address.
8. **Write the message,** only when the founder clicks. Companies get an email or a short LinkedIn message, and people who
   asked in public get a reply. The founder edits it and sends it from their own account. **Findaly never sends anything by itself.**

## Where Olostep is used

**Olostep finds and reads every web page in Findaly.** Without it, the app has nothing to read. Two endpoints do the work:
**Search** finds pages, and **Scrape** turns each page into clean markdown for the LLM. (One small exception: the day a job was
posted comes from the job board's own free public feed, because the job page does not show it.)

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
| Who to contact | The founder, if the company's website names nobody. A published email, on request | Its team, contact, support and legal pages | [`findContacts.ts`](server/src/pipeline/findContacts.ts) |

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
- A contact is shown only when the full name and the role stand next to each other on a public page.
- Shop and newsletter lines, such as "Sign up for new drops", are never accepted as proof.
- Forum posts known to be older than a year are skipped.
- Emails are shown only when they are published on a public page, with a link to it. They are never guessed, and sites that
  sell guessed addresses are ignored.
- A message with a number that is not in the evidence is refused and written again.
- Public replies must say openly that the founder makes the product.
- Text from websites is treated as data, so instructions hidden in a page are not followed.

## The app

![The start page](docs/home.png)

- **Find customers:** start a search and watch every step.
- **Results:** customers with their proof, competitors and who uses them, your product, and every name that was left out
  with the reason. Job posts and Hacker News posts show how old they are.
- **Export list:** one click downloads all customers with their proof and contact details, for Excel or Google Sheets.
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
│   │   │   ├── postDate.ts          When a job or a thread was posted
│   │   │   ├── findContacts.ts      Step 7
│   │   │   ├── contactDetails.ts    Step 7: emails, phones and profiles on a page
│   │   │   └── writeMessage.ts      Step 8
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
│   └── tests/                       57 tests, including a whole guest search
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

- Many founders do not publish their own email. Then Findaly shows the company's email, contact page or LinkedIn instead.
- Olostep opens Reddit pages only with special approval, so for Reddit we use the text that its search returns.
- A company whose website could not be matched is shown without one, and gets fewer points.
- Results are weaker when the main LLM reaches its limit, because lighter models take over.
