# OAuth Setup Copilot

## Overview

OAuth Setup Copilot is a public, demo-only developer toolkit designed to simplify OAuth integration setup.

It provides structured OAuth setup guides, integration information, configuration steps, required scopes, approval information and troubleshooting guidance.

## Features

- Preloaded OAuth integration guides.
- Google Calendar, Slack and HubSpot examples.
- Searchable integration library.
- Step-by-step setup instructions.
- OAuth scopes and configuration guidance.
- Approval and implementation information.
- Unknown application research checklist.
- Troubleshooting guidance.
- Public access without login or registration.

## Technology Stack

- Frontend: HTML, CSS and JavaScript (as implemented in the project).
- Backend: Node.js.
- Server: Express.js.
- Data: JSON files.
- Hosting: Render.
- Version Control: GitHub.

## Installation

Clone the repository:

```bash
git clone https://github.com/dushyantsinghbuckal/oauth-setup-copilot.git
cd oauth-setup-copilot
```

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Health check |
| GET | /api/apps | Integration library |
| GET | /api/guides/:id | Retrieve a guide |

## Demo Limitations

This is an educational demonstration project.

It does not perform live OAuth authorization, connect to third-party accounts, or provide live AI-powered web research.

Generated research checklists should not be treated as verified provider documentation.

No API keys, passwords, login or registration are required.

## Deployment

The application is publicly hosted on Render.

## Repository

https://github.com/dushyantsinghbuckal/oauth-setup-copilot