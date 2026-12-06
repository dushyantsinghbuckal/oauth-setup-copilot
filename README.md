# OAuth Setup Copilot — Public Demo

A small public demo of an OAuth setup guide library.

## Important limitations

- No OpenAI SDK, API key, password, login, or authentication.
- Three sample guides are included: Google Calendar, Slack, and HubSpot.
- The unknown-app flow creates a research checklist only. It does not browse the web, call an AI model, or verify provider requirements.
- Treat all sample guidance as a starting point. Confirm current requirements in official provider documentation.

## Requirements

- Node.js 18 or newer
- npm

## Run locally (Windows PowerShell)

Open a terminal in the folder containing the root `package.json`, then run:

```powershell
npm install
npm start
```

Open http://localhost:10000

Health check: http://localhost:10000/api/health

## Development

```powershell
npm run dev
```

## Deploy on Render

Create a new **Web Service** connected to this GitHub repository.

- Runtime: Node
- Root Directory: leave blank
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check Path: `/api/health`
- Environment Variables: none

Render provides the `PORT` environment variable automatically.

## Project structure

```text
oauth-setup-copilot-public-demo/
├── data/
│   └── guides.json
├── public/
│   ├── app.js
│   ├── index.html
│   └── style.css
├── server/
│   └── index.js
├── .gitignore
├── package.json
└── README.md
```
