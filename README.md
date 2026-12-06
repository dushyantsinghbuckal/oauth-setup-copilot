# OAuth Setup Copilot

AI-assisted OAuth setup research for developers and AI agent builders.

## What it does
- Browse sample guides for Google Calendar, Slack and HubSpot.
- Research an unfamiliar app name or website using Gemini 3.5 Flash-Lite with Google Search grounding.
- Separate hands-on setup estimates from external approval waiting.
- Show scopes, setup steps, blockers, source links, what was and was not tested, and uncertainties.
- Save generated guides in PostgreSQL and share them using a stable URL.
- No end-user login or OAuth credentials are collected.

## Stack
Node.js 18+, Express, vanilla HTML/CSS/JavaScript, Gemini Developer API, Google Search grounding, PostgreSQL (Neon-compatible), Render.

## Run locally
```bash
npm install
```
Set environment variables in your shell or a local, untracked `.env` file:
- `GEMINI_API_KEY`: server-side Gemini API key
- `DATABASE_URL`: PostgreSQL connection string
- `GEMINI_MODEL`: optional; defaults to `gemini-3.5-flash-lite`
- `PORT`: optional; Render provides this automatically

Do not commit `.env`, API keys, database URLs, OAuth client secrets, or tokens.
```bash
npm start
```
Open http://localhost:10000.

## Render deployment
1. Connect this repository/branch to a Render Web Service.
2. Build command: `npm install`
3. Start command: `npm start`
4. Add `GEMINI_API_KEY` and `DATABASE_URL` under Environment.
5. Optional: set `GEMINI_MODEL=gemini-3.5-flash-lite`.
6. Deploy and verify `/api/health`.

The service creates its `guides` table and index automatically at startup. PostgreSQL is used because Render instance filesystems may be ephemeral.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Service and configuration status (never returns secrets) |
| GET | `/api/apps` | Sample app library |
| GET | `/api/guides/:id` | Retrieve a sample or saved generated guide |
| POST | `/api/generate` | Research an app and persist a shareable guide |

Example request:
```bash
curl -X POST http://localhost:10000/api/generate \
  -H "Content-Type: application/json" \
  -d '{"appName":"Notion"}'
```

## Evidence and limitations
- Search-grounded public research is not the same as testing a provider console or completing OAuth.
- The app does not log into providers, create developer apps, submit reviews, or exchange OAuth tokens.
- AI-generated estimates and scope suggestions must be checked against the linked official documentation.
- A source link is not proof that every claim in the guide is supported by that page.
- The demo applies a simple per-process rate limit; for production, use shared rate limiting, monitoring, and abuse controls.
- Never enter secrets or private customer data into the research prompt.

## Security
Gemini and database credentials are read only from server environment variables. They are not sent to browser JavaScript or returned by health checks. No user accounts or passwords are implemented.

## License
Educational take-home project.


### Gemini API note

The research backend uses Google's Interactions API with `gemini-3.5-flash-lite` and Google Search grounding. The previous `gemini-2.5-flash` GenerateContent integration is obsolete for this deployment. Google documents the Interactions API as the recommended interface for new integrations.
