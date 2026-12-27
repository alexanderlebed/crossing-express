# Crossing Express — redesign (branch `redesign/case-planner`)

Date: 27 December 2026. The previous version is preserved:
- tag `legacy-2026-03-05`
- branch `main`, which is unchanged
- git history only (the archive folder was deleted on 2026-12-27 at the owner's request)

Nothing has been published to production.

## 1. Audit of the previous version: conclusions

| Area | What was there | Verdict |
|---|---|---|
| Positioning | "Sovereign Volatility Intelligence Platform", SRIM, SVI: abstract terms that do not answer "where do I move and how" | Replaced |
| SVI | Scores typed in by hand. In `data/svi.json` the "vectors" F/S/P are subjective 1–10 numbers. Four different class schemes: methodology page, ranking page, map and `/api/svi`. The claimed sources (IMF, OECD…) are not used anywhere | Removed from the product (archived) |
| Dashboard | "Real-time indicators" generated with `Math.random()`. VIX was fetched from a dead CoinDesk API | Removed |
| Signals on the home page | A random pick on each load | Removed |
| AI Advisor | 4 hard-coded lists of 5 countries, no AI | Replaced by the case engine |
| Sales funnel | The scan form went to a static page. The payment button had no handler. Personal data went into the URL | Removed |
| `api/` (live in production) | `/api/generate` is an unauthenticated proxy to OpenAI with the owner's key, so anyone can spend the budget. `/api/getPortal` and `/api/sendEmail` insert the user's `report` into a PostgREST filter without encoding, using the service key (reading other people's reports). `exportPdf` crashes | Removed; see the urgent actions |
| SEO/technical | No description, OG, favicon, robots, sitemap or 404 page. `no-store` caching on everything | Fixed |
| Mobile | The "map" overflowed the screen; tap targets were 17–19 px | Fixed |
| Content | The crisis monitor had not been updated since 5 March 2026. Turkey, Israel and Jordan appeared in the text but not in the data | Removed |

## 2. The new product

One scenario: **"I want to move. Where, how, and what exactly do I do?"**
`/start` (questionnaire) → `/case` (personal migration case) → legal review → personal agent.

### Information architecture

| Page | Purpose | Next action |
|---|---|---|
| `/` | What it is, what you get, one way to start | Start your case |
| `/start` | 5 steps, about 25 questions, draft saved automatically | See my results |
| `/case` | The case: countries (fit and access shown separately), requirements check, missing information, obstacles, documents and steps with ticks, questions for a lawyer, review, agent, sources, PDF, case file | Tick progress / request review / save the PDF |
| `/routes`, `/routes/spain-digital-nomad` | Verified routes with sources and the date of the last check | Check if you qualify |
| `/countries` | Facts for 32 countries with sources, no rating | Start your case |
| `/review` | Lawyer's workspace (DEMO) | Correct / ask a question / approve a version |
| `/how-it-works` | Method, pricing, data, agents | — |
| `/privacy`, `/terms`, `/404` | Required pages | — |

### What was removed, changed and added

- **Removed (code kept only in git history):**
  - SVI pages: index, map, ranking, explorer, observatory, compare, crisis monitor, tool, scan
  - dashboards
  - SRIM pages: core, diagram, document system, methodology
  - "institutional" pages: council, institute, charter, doctrine, principles, origin, identity, paper-01, research
  - paid pages with no product: purchase, report, sovereign, lab, portal
  - `assistant`, `api/*`
  - the Stripe, pdfkit and resend dependencies
- **Changed:**
  - the AI Advisor became the case engine
  - the "country observatory" became `/countries`, with sources
  - the methodology became `/how-it-works#method`
- **Added:**
  - the questionnaire and the case
  - the verified Spain route
  - the requirements engine and unit tests
  - case storage, versions and material facts
  - the one-page PDF
  - export and import of the case file
  - the lawyer workspace (demo)
  - hand-over to an agent through AI Agent ID
  - privacy and terms
  - 301 redirects from every old URL
  - CSP and security headers
  - sitemap, robots and favicon

### Main decisions and why

1. **SVI removed rather than "improved".** The index had no reproducible calculation and no data sources, so it could not be honestly rescued. Any composite score of "stability" for a country is a judgement passed off as precision. Instead, `/countries` shows a few objective indicators (World Bank / UNODC) with the year and source, and how well a country fits is explained point by point for the specific person.
2. **"Fit" and "access" are kept apart.** A country can suit someone perfectly and still give them no route. Legal access is limited to what is verified: citizenship, EU free movement and the Spain route. Everything else is labelled "not yet verified", with a link to the official portal.
3. **A deterministic engine, not an LLM.** Requirements cannot be made up, the result can be reproduced and tested, and it costs nothing in API fees. An LLM may be useful later for explanations, but not for legal conclusions.
4. **No server and no accounts.** The case lives in the user's localStorage, with a JSON file for moving between devices and for exchanging with a lawyer. Personal data such as income, citizenship and criminal record never reaches our servers, and there is no new paid service. The cost: no syncing between devices, and the lawyer review in demo mode works within one browser or by file exchange.
5. **Material facts and versions.** The hash of 20 legally significant fields decides when a new version starts. An approval is tied to the hash, so if the facts change, the status becomes "needs re-review".
6. **The PDF comes from print.** A separate one-page A4 layout, saved through "Save as PDF" in the browser. This needs no server or libraries. The A4 layout was checked: about 770 of 1032 px are used.
7. **English** as the interface language for an international audience. Russian and Spanish are next.

## 3. The Spain Digital Nomad route

- Every requirement is tied to the BOE, UGE-CE, Sede, a consulate, BOE RD 126/2026 or AEAT; see `docs/research/spain-dnv-sources.md`. Last checked: 26/12/2026.
- **Income threshold for 2026:**
  - €2,442 for the applicant, +€916 for the first family member, +€305 for each additional one (14-payment basis, as consulates publish it)
  - in parallel, the 12-payment figure is shown (€2,849 for one person)
  - when income falls between the two figures, the case says "confirm with a lawyer" instead of guessing
- **Corrections compared with widely held beliefs:**
  - criminal record certificates cover **2 years** plus a declaration for 5 (not 5 years of certificates)
  - self-employed people go into RETA only
  - switching from non-lucrative residence is not allowed
- What could not be verified is listed on the route page itself.

## 4. Testing

- **Unit tests:** `npm test` passes 14 of 14:
  - thresholds
  - EU citizen
  - low income
  - borderline income
  - family
  - freelancer over 20%
  - local job or retiree
  - irregular stay
  - missing data
  - unverified countries
  - different people get different results
  - fact hash
  - plan contents
- **E2E** in a browser on a local server:
  - questionnaire: validation, conditional questions, draft, editing
  - case for a US citizen; EU citizen (DE); retiree (RU), where the result is honestly "no verified route"
  - review cycle: request → lawyer's question → approval blocked until the client answers → answer → approval → change of income → version 2 and "needs re-review"
  - ticks survive a reload
  - agent lookup against the live aiagentid.org: found, not found, invalid format; download blocked until consent is given
  - importing an invalid file is refused
- **Mobile, 375 px:** all 11 pages without horizontal scroll; the menu works.
- **Links:** internal links 0 broken. External links: 56 checked; 403s come from bot protection (the pages open in a browser), and one dead link to exteriores.gob.es was replaced. Links to crossing.express are canonical URLs and will work after the deploy.
- **Performance:** a page is 3 requests and about 32 KB, with no external fonts or scripts.
- **Not tested:**
  - real printing to PDF in Safari or Firefox (checked in Chromium with print styles applied)
  - deploy to Vercel: CSP, redirects and cleanUrls were tested only through the local server

## 5. Urgent: the current production (`main`)

These problems are live **now** and do not depend on merging this branch:

1. `/api/generate` is an open proxy to OpenAI (if `OPENAI_API_KEY` is set in Vercel).
2. `/api/getPortal` and `/api/sendEmail` use `SUPABASE_SERVICE_KEY` with filter injection.

Recommended:
- delete or rotate `OPENAI_API_KEY`, `SUPABASE_SERVICE_KEY`, `STRIPE_SECRET_KEY` and `RESEND_API_KEY` in the Vercel settings, or
- deploy this branch, where `/api/*` no longer exists and redirects to `/`.

## 6. Running costs

| Item | Cost |
|---|---|
| Hosting (Vercel) | Hobby is $0 but does not allow commercial use; with payments, Pro at $20/month |
| APIs (OpenAI, Supabase, Stripe, Resend) | $0: none are used |
| aiagentid.org, World Bank | $0 |
| Domain | the current renewal |
| Main recurring cost | **time to re-verify routes**: about 2–4 hours per route each quarter, plus when the SMI or the law changes |

## 7. Readiness for public launch

**The product works, but it is not ready for public launch.** Blockers:

1. The operator's legal name and address are missing in `/privacy` and `/terms` (data controller under GDPR and LSSI). Marked `LAUNCH TODO`.
2. A Spanish immigration lawyer should read the route page and the engine's checks. It is information, but the user relies on it.
3. Close the risks in section 5 in production.
4. GitHub Pages also publishes `main` (CNAME `crossing.express`) — switch it off so there is one source of truth.
5. Make sure `hello@crossing.express` receives mail.

Nice to have before launch:
- a second route
- a Russian interface
- a privacy-friendly analytics counter (none right now)

## 8. Commercial model (recommended)

1. **Free:** analysis, case, plan, PDF. This is the hook: the person sees the value first.
2. **Legal review of a case version:** a flat fee per case, with partner lawyers (Crossing takes a commission). This is the most natural paid step: the case already has "questions for a lawyer" and versions with approval.
3. **Application support:** a package from the lawyer.
4. **The ZEQ agent subscription** is ZEQ's revenue; Crossing is a source of agents (a referral or revenue share).

No payment infrastructure has been built, as agreed. The pricing table on `/how-it-works#pricing` only shows what is free and what is in preparation, with an email for updates.

## 9. Further integration with ZEQ and AI Agent ID

See `docs/integration/zeq-agent-id.md`. In short:
- now: a link to create an agent in ZEQ, checking an agent through the registry, and a hand-over file with consent
- next: a one-time import code on the ZEQ side (`/pi/v1/import`), the case kind `visa` in `cases.py`, and NewHere as the receiver after the move

## 10. How to run and change it

```bash
npm test              # engine tests
npm run build:site    # rebuild the pages from src/pages and the data
```

- `src/pages/*.html` — page fragments (front matter in the first comment)
- `assets/js/data/` — the route data and country data, the single source of truth
- `assets/js/engine.js` — the logic, with no DOM
- `scripts/build.mjs` — the layout and the generated route and country pages
- the built `*.html` files are committed, so the host needs no build step
