# OAuth Setup Copilot

OAuth Setup Copilot helps developers and AI-agent builders investigate OAuth setup requirements for third-party applications.

## Live demo and repository

- Render demo: https://oauth-setup-copilot-1.onrender.com
- GitHub: https://github.com/dushyantsinghbuckal/oauth-setup-copilot
- Active development branch: `feature/live-oauth-research-agent`

## What it does

- Search a catalogue of 100 integration providers. The catalogue is an app discovery index, **not 100 pre-verified OAuth guides**.
- Open curated sample guides for Google Calendar, Slack and HubSpot.
- Research an unfamiliar app using Gemini with Google Search grounding.
- Generate shareable research guides and persist them in PostgreSQL.
- Separate estimated hands-on setup effort from external approval waiting.
- Show OAuth support status, possible scopes, blockers, source citations, uncertainty notes, research timestamp and confidence indicator.
- Explain which research/checklist work an agent can do and which provider-console actions remain the developer's responsibility.
- Accept feedback about incorrect, outdated or helpful guides.

## Important trust and security boundaries

- Search-grounded public-web research is not equivalent to a live provider-console test.
- The app does not log in to providers, create OAuth applications, submit verification, exchange authorization codes, or validate live tokens.
- Google Search citations are displayed when Gemini returns them. A citation does not automatically prove every statement in the guide; inspect the source and confirm each important claim.
- Catalogue entries marked “Research on demand” are not verified guides.
- Never enter OAuth client secrets, access tokens, refresh tokens, passwords or private customer data. The app does not need them.
- The Gemini API key and PostgreSQL connection string are server-side Render environment variables and must never be committed to GitHub or sent to the browser.
- The app is a public demo without end-user authentication. Rate limiting is process-local and is not a substitute for a distributed production abuse-control system.

## Stack

- Node.js 18+
- Express
- Vanilla HTML, CSS and JavaScript
- Gemini Interactions API with Google Search grounding
- PostgreSQL (Neon recommended)
- Render

## Run locally

```bash
git clone https://github.com/dushyantsinghbuckal/oauth-setup-copilot.git
cd oauth-setup-copilot
npm install
npm start
```

The server starts on `PORT` (Render supplies this; locally it defaults to 10000). The sample library and health route can run without secrets. AI guide generation requires both a database and Gemini key.

## Environment variables

Configure these in the Render service's Environment settings. Do not place real values in this README or commit an `.env` file.

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Yes for AI research | Gemini API key; server-side only |
| `DATABASE_URL` | Yes for persistent generated guides | PostgreSQL connection string |
| `GEMINI_MODEL` | No | Optional Gemini model override; default is `gemini-3.5-flash-lite` |
| `PORT` | Render-managed | HTTP port |

Use Neon's pooled connection string for a serverless web service and retain its SSL query parameters. If the database password was ever exposed in a screenshot, chat, log, or commit, rotate it in Neon and update Render's `DATABASE_URL` immediately.

On startup the service creates the `guides` table and index. The feedback endpoint creates `guide_feedback` on first use.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Reports service, AI-key presence and DB configuration (never returns secrets) |
| GET | `/api/apps` | Returns up to 100 catalogue entries; optional `q` and `category` filters |
| GET | `/api/guides/:id` | Loads a sample guide or persisted generated guide |
| POST | `/api/generate` | Researches and persists an unfamiliar app guide |
| POST | `/api/feedback` | Stores incorrect/outdated/helpful feedback |

## Automated smoke tests

```bash
npm test
```

The smoke suite starts the app without credentials and checks health, static frontend delivery, catalogue count, sample guide retrieval, invalid input and the expected no-database response for a valid generation request. It does not consume Gemini quota or perform a live OAuth flow.

## Design decisions

- A static catalogue keeps discovery fast and avoids falsely claiming that every app already has a verified setup guide.
- Guides are generated on demand to reduce stale duplicated instructions.
- Generated guides are persisted in PostgreSQL because Render's local filesystem is ephemeral.
- Gemini and database credentials remain server-side.
- Public search research is explicitly distinguished from provider-console actions and live OAuth verification.

## Known limitations

- No user accounts, team workspaces or private guide permissions.
- No provider login, OAuth registration automation, token storage or live OAuth validation.
- Citation coverage is source-level rather than a guaranteed claim-by-claim proof graph.
- Confidence is a heuristic based on the number of citations returned, not a calibrated probability.
- Research freshness is timestamped at generation time; the app does not automatically refresh guides.
- Rate limiting is in-memory and resets on service restart.
- Human review of official provider documentation remains necessary before production implementation.
