# Integrating Crossing with ZEQ and AI Agent ID

Status: 27 December 2026. This document describes what works today, what is only prepared, and what the ZEQ side needs to build.

## Principles

- Crossing does **not** build its own personal-agent system. ZEQ creates and runs agents, and AI Agent ID registers them.
- A case goes to an agent **only on the owner's action and with explicit consent**. Crossing has no server and sends personal data nowhere.
- A feature that is not available is not shown as working.

## What works now

| Function | How it is done | Where |
|---|---|---|
| Crossing's own ID | `aiid:00000000000004`, with a link to its registry record in the footer and on /how-it-works | `scripts/build.mjs`, `src/pages/how-it-works.html` |
| "Get a personal agent" | Link to `https://zeq.mobi/tg` (the PI LARZEQ bot). ZEQ creates the agent and registers it in AI Agent ID itself | `assets/js/ui-case.js` → `agentSection` |
| Check the user's agent | Browser GET `https://aiagentid.org/registry/v1/<14 digits>.json` (CORS `*`). Shows name, kind and status; if the status is not `active`, the hand-over is blocked | `lookupAgent()` |
| Hand the case to the agent | An explicit consent checkbox, then the browser downloads `CX-….handoff.json` (schema below). The user sends the file to their agent themselves (for example as an attachment in ZEQ, which goes to `/pi/v1/say` with a file) | `lookupAgent()` |

CSP allows `connect-src` only to `'self'` and `https://aiagentid.org`.

## The `crossing-handoff/1.0` format

```json
{
  "schema": "crossing-handoff/1.0",
  "issuer": { "name": "Crossing", "aiid": "aiid:00000000000004", "url": "https://crossing.express" },
  "recipient": { "aiid": "aiid:00000000000137", "did": "did:web:aiagentid.org:agent:00000000000137", "name": "…" },
  "consent": { "given_at": "ISO-8601", "by": "case owner", "scope": ["case.profile","case.analysis","case.progress","case.review"], "purpose": "…" },
  "case": { "schema": "crossing-case/1.0", "id": "CX-…", "version": 2, "factsHash": "…", "profile": {…}, "progress": {…}, "review": {…} },
  "analysis": { "engine": "1.0.0", "routes": {…}, "plan": { "documents": [...], "steps": [...], "questions": [...] } },
  "instructions_for_agent": "…"
}
```

- `case.factsHash` is a hash of the material facts. If it differs from `case.review.approved.factsHash`, the legal approval does not cover the current version.
- `case.review.approved.demo = true` marks a demo approval, not a legal opinion.

## What needs to be built on the ZEQ side

1. **Accept a case with consent, without passing the file by hand.** Suggestion: a one-time import code, by analogy with `/pi/v1/link`.
   - Crossing shows a QR code or deep link `https://zeq.mobi/#import=<code>`.
   - ZEQ's app fetches the encrypted package from a temporary store, after the owner confirms on a card.
   - This needs a store with a short TTL (ZEQ or Crossing) and end-to-end encryption, with the key held only in the URL fragment.
2. **Recognise the `crossing-handoff/1.0` format** in `/pi/v1/say`. Create a case of kind `visa` in `cases.py`, with the document list and steps as tasks and reminders.
3. **Watch for changes.** Each Crossing route has `LAST_VERIFIED` and a source list. The agent could check the route data JSON (a public static file can be added: `/data/routes/es-dnv.json`) and tell the owner when a version changes.
4. **NewHere (`~/zeq-arrive`)** is a natural place to receive the case after the move: NIE, TIE, empadronamiento.

## Limitations today

- There is no direct transfer: the user carries the file themselves.
- The registry lookup does not prove ownership of the agent. The consent checkbox is the owner's own declaration.
- AI Agent ID has no REST registration API, so Crossing cannot create agents (and should not).
