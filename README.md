# Findaly

**Try it live: [findaly-app.vercel.app](https://findaly-app.vercel.app)** (no login needed)

**Find your next customers, with proof.**

Finding the first customers is slow: founders read job posts, forums and competitor websites by hand. Findaly
does it in a few minutes. Enter your product's website, just its name, or a short description, and it searches the live web with
[Olostep](https://www.olostep.com) for companies that need it. Every one comes with the exact words that prove
it and a link to the page. Then one click writes an outreach email from that proof.

Open the example on the start page to see a real, finished search without waiting.

Built for the *Agents at Work* hackathon by Olostep and Dev Weekends.

## How it works

1. **Understand the product.** There are three ways to start:
   - **Website:** Olostep scrapes it.
   - **Name:** Olostep searches for its website, and the founder confirms it: "Is this your website?"
   - **Description:** for a product without a website, such as a physical one.

   Then an LLM writes the summary and all search phrases.
2. **Find competitors.** Olostep searches the web. The more results name a competitor, the higher it goes, and it
   counts only if its website opens and shows its name.
3. **Find customers** in four places at the same time:

   | Source | What Olostep does | Why it matters |
   |---|---|---|
   | Competitors' customers | Finds and scrapes their customer pages | They already pay for something like yours |
   | Hiring posts | Searches job boards, then scrapes each post | They are spending money on this problem now |
   | Public complaints | Searches Reddit and Hacker News, and scrapes the threads it can open | They say the problem in their own words |
   | Web search | Searches for the kind of company that buys | New names nobody has listed yet |

4. **Clean the list.** Code joins repeats and removes competitors and existing customers. An LLM removes giants and
   companies with no clear need. Each one keeps its reason, and the founder can read it.
5. **Research the best ones.** Olostep scrapes each company's own website. The LLM says what it would use the product for.
6. **Rank.** Fixed points for the kind of evidence and for the fit, so the order can always be explained.
7. **Search again if needed.** With fewer than 10 good companies, Findaly decides to search from other angles.
8. **Write the message,** only when the founder clicks. Companies get an email, people who asked in public get a reply.
   The founder edits it and sends it from their own Gmail. Findaly never sends anything.

## The pages

- **Find customers:** start a search and stay here. Each product gets a card: it shows every step while Findaly works, and
  opens the results when they are checked.
- **Results:** one tab per kind of data. Customers are grouped by how they were found, each with its proof, the reason it
  fits and the message. Competitors show which of those customers use them. Every name that was left out is listed with
  the reason, and the founder can put it back.
- **My searches:** the same cards for every saved search, with how many messages are waiting, sent and answered.
- **Outreach:** all messages in one list, so the founder knows who to follow up with.
- **Profile:** name, role, product and website. Findaly signs the messages with it.

The first two pages work without an account. The others need a login, because they show saved work.

## How Olostep is used

Olostep is the only source of web data. Everything goes through one file,
[`server/src/services/olostep.ts`](server/src/services/olostep.ts):

- **Search** finds the founder's website from a name, competitors, job posts, threads and possible customers, with `includeDomains` for job boards and forums.
- **Scrape** turns every page into markdown: the product, competitors, customer pages, job posts and each company's own site.
- **Credits are counted before every request,** so a search can never go over its limit (250 credits). Some are kept for
  reading company websites, and extra web searches run only when there are too few good customers.
- A slow or broken page costs only itself. After 20 seconds the search goes on without it.

## Why you can trust the results

**Olostep finds it, the LLM reads it, and code verifies it.**

- If a name or quote from the LLM is not really on the page, the lead is dropped.
- A company found only by web search must show the need on its own website.
- Forum posts older than a year are skipped.
- Email addresses are shown only when the company publishes them on its own site. They are never guessed.
- A message with a number that is not in the evidence is refused and written again.
- Public replies must say openly that the founder makes the product.
- Text from websites is treated as data. Instructions hidden in a page are not followed.

**Known limits:** Olostep opens Reddit pages only with special approval, so for Reddit we use the text its search returns.
A company whose website could not be matched is shown without a website. Results are weaker when the free LLM limits are
used up, because lighter models take over.

## Project structure

```
findaly/
├── server/                     Node.js + Express API
│   ├── src/
│   │   ├── index.ts            Starts the server
│   │   ├── app.ts              Connects routes and middleware
│   │   ├── types.ts            Shared types
│   │   ├── config/             Settings from .env
│   │   ├── routes/             API endpoints
│   │   ├── middleware/         Login check and error handling
│   │   ├── services/           Olostep and LLM clients
│   │   ├── pipeline/           The customer search, one file per step
│   │   │   ├── run.ts          Runs the steps in order
│   │   │   └── sources/        The four places we look for customers
│   │   ├── database/           Supabase queries
│   │   └── utils/              Text, name and quote checks
│   ├── demo/                   The saved example, a real search
│   ├── scripts/                Records a new example
│   ├── supabase/migrations/    Database tables and privacy rules
│   └── tests/
└── client/                     React + Vite web app
    ├── public/
    └── src/
        ├── pages/              One file per screen
        ├── components/         Parts used by the screens
        │   └── find/           Start, progress and results of a search
        └── lib/                API calls, navigation, data loading
```

**Built with** React, Vite, Tailwind, Express, TypeScript, Supabase and the Vercel AI SDK. Gemini, Groq, OpenAI and
Anthropic all work. When one reaches its limit, Findaly moves to the next.

Start reading at [`server/src/pipeline/run.ts`](server/src/pipeline/run.ts).

## Run it

You need Node.js 22 or newer, an Olostep API key, and a key for Gemini, Groq, OpenAI or Anthropic.

**Server**

```
cd server
npm install
cp .env.example .env
npm run dev
```

Add your keys to `server/.env` before `npm run dev`.

**Client**, in a second terminal

```
cd client
npm install
npm run dev
```

Open http://localhost:5173. It works without an account. For login and saved searches, create a Supabase
project, run the SQL files in `server/supabase/migrations` in order, and fill in the Supabase keys.

**Tests:** `npm test` in `server`.

**New example:** `npm run save-demo -- yourproduct.com` in `server`.

**Put it online:** the app runs as two Vercel projects from this repository.

| Project | Root directory | Environment variables |
| --- | --- | --- |
| API | `server` | Everything in `server/.env.example`, with `CLIENT_URL` set to the address of the web app |
| Web app | `client` | None. The address of the API is in `client/.env.production` |

## Thanks

The idea of finding customers through public signals was inspired by Inroad, an open-source project from the same
community. Findaly was written from scratch for this hackathon.
