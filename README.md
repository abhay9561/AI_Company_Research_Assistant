# Company Research Assistant

Give it a company name or a website, it goes and researches the company, figures out who its competitors are, and spits out a PDF you can download. Built as a submission for Relu Consultancy's AI & Automation Developer hackathon.

## The idea

The brief wanted something that could take a company name (or a URL) and produce a research report on it automatically — the kind of thing you'd normally do by hand before a sales call or an investor pitch. So the flow is:

1. Take the input, figure out if it's a URL or just a name
2. If it's a name, search for the official site (Serper.dev)
3. Crawl the site itself — home page, about, products, pricing, contact, whatever exists
4. Search around a bit more for stuff that isn't on the site (phone numbers, addresses, who else is in this space)
5. Hand all of that to an LLM through OpenRouter and ask it to write a summary, pull out pain points, and list competitors
6. Show it in a chat-style UI while it's working (so it doesn't look frozen for 20+ seconds)
7. Generate a PDF at the end
8. Optionally push the report to a Discord channel (this was a bonus requirement)

No login, no database — everything's stateless per request except whatever's sitting in the browser's memory for that session (Discord token, applicant info, etc).

## Stack

Next.js (App Router) + TypeScript, one project, deployed as one thing. Tailwind for styling. `cheerio` for parsing crawled HTML, `pdf-lib` for the PDF (didn't want to deal with a headless browser on a serverless function — pdf-lib is slower to lay out by hand but way less likely to break on deploy).

The research endpoint streams progress back over SSE instead of one big blocking request/response — otherwise the UI just sits there for 15-20 seconds looking broken while it crawls and calls the AI.

## Folder layout

```
app/
  page.tsx                 landing page + chat UI
  layout.tsx                fonts/metadata
  api/research/route.ts     the actual pipeline — resolve → crawl → search → AI → stream back
  api/pdf/route.ts          turns a report object into a PDF
  api/discord/route.ts      sends the report to Discord
  api/models/route.ts       list of models for the dropdown
components/
  ChatInterface.tsx         state + the SSE reading loop
  ProgressTimeline.tsx      the live step-by-step log
  CompanyReportCard.tsx     renders the finished report, download/send buttons
  SettingsPanel.tsx         model picker + discord creds + applicant info
  MessageBubble.tsx         just the chat bubble wrapper
lib/
  serper.ts                 search + resolving a name to a website
  crawler.ts                 crawling logic
  openrouter.ts               AI call + JSON parsing
  pdf-generator.ts            the PDF layout
  discord.ts                   discord bot API call
  url-utils.ts                  is-it-a-url check
  types.ts                      shared types
```

## Getting it running

```bash
npm install
cp .env.example .env.local
```

Open `.env.local` and drop in two keys:

```
SERPER_API_KEY=...
OPENROUTER_API_KEY=...
```

Get a Serper key at serper.dev, an OpenRouter key at openrouter.ai/keys. Both have free tiers, enough to test with.

Then:

```bash
npm run dev
```

and open localhost:3000. Type a company name and watch it go.

For production:

```bash
npm run build
npm run start
```

Discord bot token and channel ID aren't env vars — you enter those in the Settings panel in the app itself at runtime, since the assignment specifically said no persistence/accounts. They just live in React state for that tab.

## Deploying

Pushed to GitHub → import into Vercel → add the two env vars in the project settings → deploy. That's it, single project, no separate backend to stand up. Netlify/Cloudflare should work the same way as long as the API routes run on Node (not edge — cheerio and pdf-lib need Node).

## Things worth knowing if you're reading the code

- The crawler grabs one page per category (about, products, pricing, etc) instead of doing a full site crawl. Keeps it fast enough to finish inside one serverless function call.
- The AI prompt forces JSON output (`response_format: json_object`), but there's a fallback regex-based parse in `openrouter.ts` in case a model ignores that and wraps the JSON in prose or markdown fences anyway — some models do this even when told not to.
- pdf-lib's built-in fonts only cover Latin-1 characters. First real test (a company with ₹ in its numbers) crashed the PDF step immediately, so there's now a sanitizer in `pdf-generator.ts` that swaps out currency symbols/smart quotes/dashes for ASCII equivalents before anything gets drawn.
- Discord upload is multipart form data with a `payload_json` field — their API doesn't take JSON directly when there's a file attached.

## If something breaks

- `npm install` not `npn install` (yes, this happened)
- If you get "OPENROUTER_API_KEY is not configured," restart the dev server — env vars only load on startup, not on save
- Check the env file is actually `.env.local` and not `.env.local.txt` (Windows likes to hide extensions)
- If the crawler comes back with barely anything, the site's probably rendering content with JS and a plain fetch can't see it — the report will lean more on the search snippets in that case
