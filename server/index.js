import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_FILE = path.join(ROOT, "data", "guides.json");
const PORT = Number(process.env.PORT || 10000);

app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(ROOT, "public")));

async function readGuides() {
  const raw = await fs.readFile(DATA_FILE, "utf8");
  return JSON.parse(raw);
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "OAuth Setup Copilot",
    mode: "public-demo",
    aiEnabled: false,
    authentication: false
  });
});

app.get("/api/apps", async (_req, res) => {
  try {
    const guides = await readGuides();
    res.json(guides.map(({ id, name, provider, category, description, difficulty }) =>
      ({ id, name, provider, category, description, difficulty })));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the app library." });
  }
});

app.get("/api/guides/:id", async (req, res) => {
  try {
    const guides = await readGuides();
    const guide = guides.find(item => item.id === req.params.id);
    if (!guide) return res.status(404).json({ error: "Guide not found." });
    res.json(guide);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load this guide." });
  }
});

// Demo-only guide generation: creates a clearly labelled research checklist.
// It does not claim to have investigated the provider or verified its OAuth setup.
app.post("/api/generate", async (req, res) => {
  const appName = String(req.body?.appName || "").trim();
  if (appName.length < 2 || appName.length > 160) {
    return res.status(400).json({ error: "Enter an app name or website (2–160 characters)." });
  }

  const cleanName = appName.replace(/[<>]/g, "").slice(0, 100);
  const slug = cleanName.toLowerCase().replace(/https?:\/\//g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 45) || "new-app";

  const guide = {
    id: `demo-${slug}`,
    name: cleanName,
    provider: "Needs verification",
    category: "Unclassified",
    description: "Demo investigation worksheet for an app that is not in the sample library.",
    difficulty: "Unknown",
    activeMinutes: "Not estimated — provider documentation has not been researched.",
    approvalWait: "Not confirmed. Check the provider's current review and verification policy.",
    approvalStatus: "Not verified. This demo does not contact the provider or perform live web research.",
    oauthSupport: "Not confirmed",
    scopes: ["Identify the minimum permissions required for the intended integration."],
    steps: [
      { title: "Find the official developer portal", detail: `Search for the official developer documentation for ${cleanName}. Confirm that the domain belongs to the provider.`, url: "" },
      { title: "Confirm OAuth support", detail: "Look for OAuth 2.0 or OpenID Connect documentation. Do not assume that an API key or personal access token is OAuth.", url: "" },
      { title: "Check app registration requirements", detail: "Record account type, developer verification, business verification, redirect URI rules, and any review requirements.", url: "" },
      { title: "Identify required scopes", detail: "List only the permissions needed for the integration. Check whether sensitive scopes require extra review.", url: "" },
      { title: "Create a test application", detail: "If the provider permits it, register a development app and use a local test environment. Never publish client secrets.", url: "" },
      { title: "Test the authorization flow", detail: "Validate redirect URI matching, consent, callback handling, token refresh, and error cases using test credentials.", url: "" }
    ],
    blockers: [
      "OAuth support and current provider requirements have not been verified.",
      "Provider approval, verification, or production access may be required.",
      "Exact scopes, setup labels, and timelines must be confirmed in official documentation."
    ],
    sources: [],
    verifiedNote: "DEMO ONLY: this is a generated research checklist, not research-backed provider guidance. No web search or provider verification was performed. Replace this draft with findings from official documentation before relying on it.",
    generated: true,
    createdAt: new Date().toISOString()
  };

  res.json(guide);
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(ROOT, "public", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`OAuth Setup Copilot running on port ${PORT}`);
});