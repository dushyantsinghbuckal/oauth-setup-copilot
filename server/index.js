import express from "express";
import pg from "pg";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { Pool } = pg;
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 10000);
const configuredModel = process.env.GEMINI_MODEL || "";
const MODEL = configuredModel && configuredModel !== "gemini-2.5-flash"
  ? configuredModel
  : "gemini-3.5-flash-lite";
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes("neon.tech") ? { rejectUnauthorized: false } : undefined,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  max: 5
}) : null;

app.use(express.json({ limit: "30kb" }));
app.use(express.static(path.join(ROOT, "public")));

const requestTimes = new Map();
function generationLimit(req, res, next) {
  const key = req.ip || "unknown";
  const now = Date.now();
  const recent = (requestTimes.get(key) || []).filter(t => now - t < 60 * 60 * 1000);
  if (recent.length >= 8) return res.status(429).json({ error: "Research limit reached. Please try again in an hour." });
  recent.push(now);
  requestTimes.set(key, recent);
  next();
}

async function initializeDatabase() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS guides (
      id UUID PRIMARY KEY,
      app_name TEXT NOT NULL,
      guide JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS guides_created_at_idx ON guides(created_at DESC);
  `);
}

function extractJson(text) {
  const cleaned = String(text || "").trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
  return JSON.parse(cleaned);
}

function sourceList(candidate, suggested) {
  const found = [];
  const chunks = candidate?.groundingMetadata?.groundingChunks || [];
  for (const chunk of chunks) {
    const web = chunk.web;
    if (web?.uri && /^https:\/\//i.test(web.uri)) {
      found.push({ title: web.title || new URL(web.uri).hostname, url: web.uri, evidence: "Google Search result" });
    }
  }
  for (const item of (Array.isArray(suggested) ? suggested : [])) {
    if (item?.url && /^https:\/\//i.test(item.url)) {
      found.push({ title: String(item.title || "Source").slice(0, 180), url: item.url, evidence: "AI-suggested; verify before relying on it" });
    }
  }
  return [...new Map(found.map(s => [s.url, s])).values()].slice(0, 12);
}

async function researchApp(appName) {
  if (!process.env.GEMINI_API_KEY) {
    const error = new Error("AI research is not configured yet. Add GEMINI_API_KEY to the Render service environment.");
    error.status = 503;
    throw error;
  }
  const prompt = `You are OAuth Setup Copilot, a cautious technical research agent helping developers configure integrations.
Research this app/provider: "${appName}".
Use Google Search grounding. Prioritize official provider documentation, developer portals, OAuth docs, scopes pages, and verification policies. Do not invent URLs, scopes, approval steps, or timings. If information is unavailable, say "Not confirmed".
Return ONLY a JSON object with these fields:
{
 "provider": string, "category": string, "description": string,
 "difficulty": "Easy"|"Medium"|"Hard"|"Unknown",
 "activeMinutes": string, "approvalWait": string, "approvalStatus": string,
 "oauthSupport": "Confirmed"|"Not confirmed"|"Not supported",
 "scopes": string[],
 "steps": [{"title":string,"detail":string,"url":string}],
 "blockers": string[],
 "sources": [{"title":string,"url":string}],
 "tested": string[],
 "notTested": string[],
 "uncertainties": string[]
}
Requirements: distinguish active hands-on setup time from external review/approval waiting. Time estimates must be clearly marked estimates and explain assumptions. Provide 4-8 ordered steps. Use least-privilege scopes only when official sources support them; otherwise state that scopes need confirmation. Include practical OAuth details such as app registration, redirect URI, consent, testing, distribution and token handling where applicable. Never claim you logged into a provider, created an app, obtained credentials, submitted an approval, or tested a live OAuth flow. In tested, say public documentation/search was reviewed only; no provider console or live OAuth test was performed. Include explicit uncertainty for any unverified point. URLs must be direct https links and preferably official domains.`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    // Google recommends the Interactions API for new Gemini integrations.
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: MODEL,
        input: prompt,
        tools: [{ type: "google_search" }],
        store: false
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.error?.message || "Gemini research request failed.";
      const error = new Error(response.status === 429
        ? "Gemini quota is temporarily exhausted. Check Google AI Studio usage and retry later."
        : message);
      error.status = response.status === 429 ? 429 : 502;
      throw error;
    }
    if (payload.status && payload.status !== "completed") {
      const error = new Error(`Gemini interaction did not complete (status: ${payload.status}). Please retry.`);
      error.status = 502;
      throw error;
    }
    const outputBlocks = (payload.steps || [])
      .filter(step => step.type === "model_output")
      .flatMap(step => step.content || [])
      .filter(block => block.type === "text");
    const text = outputBlocks.map(block => block.text || "").join("\\n").trim();
    if (!text) {
      const error = new Error("Gemini returned no guide text. Please retry.");
      error.status = 502;
      throw error;
    }
    const data = extractJson(text);
    const allowedDifficulty = ["Easy", "Medium", "Hard", "Unknown"];
    const allowedOauth = ["Confirmed", "Not confirmed", "Not supported"];
    const cleanArray = value => Array.isArray(value) ? value.map(v => String(v).slice(0, 700)).slice(0, 15) : [];
    const citationSources = outputBlocks.flatMap(block => block.annotations || [])
      .filter(annotation => annotation.type === "url_citation" && /^https:\/\//i.test(annotation.url || ""))
      .map(annotation => ({
        title: String(annotation.title || new URL(annotation.url).hostname).slice(0, 180),
        url: annotation.url,
        evidence: "Google Search citation"
      }));
    const sources = [...new Map(citationSources.map(source => [source.url, source])).values()].slice(0, 12);
    return {
      id: randomUUID(),
      name: appName,
      provider: String(data.provider || "Not confirmed").slice(0, 100),
      category: String(data.category || "Unclassified").slice(0, 80),
      description: String(data.description || "Research summary generated from public sources.").slice(0, 500),
      difficulty: allowedDifficulty.includes(data.difficulty) ? data.difficulty : "Unknown",
      activeMinutes: String(data.activeMinutes || "Not confirmed").slice(0, 300),
      approvalWait: String(data.approvalWait || "Not confirmed").slice(0, 300),
      approvalStatus: String(data.approvalStatus || "Not confirmed").slice(0, 500),
      oauthSupport: allowedOauth.includes(data.oauthSupport) ? data.oauthSupport : "Not confirmed",
      scopes: cleanArray(data.scopes),
      steps: (Array.isArray(data.steps) ? data.steps : []).slice(0, 10).map(s => ({
        title: String(s.title || "Setup step").slice(0, 160),
        detail: String(s.detail || "").slice(0, 900),
        url: /^https:\/\//i.test(String(s.url || "")) ? String(s.url).slice(0, 1000) : ""
      })),
      blockers: cleanArray(data.blockers),
      sources,
      tested: cleanArray(data.tested),
      notTested: cleanArray(data.notTested),
      uncertainties: cleanArray(data.uncertainties),
      agentCan: cleanArray(data.agentCan || ["Research public provider documentation and summarize requirements.", "Prepare checklists and flag uncertainties."]),
      developerMust: cleanArray(data.developerMust || ["Sign in to the provider portal and create/configure the OAuth application.", "Approve scopes, configure redirect URIs, and complete provider verification.", "Secure credentials and test the live authorization flow."]),
      confidence: sources.length >= 4 ? "Medium" : sources.length > 0 ? "Low" : "Insufficient evidence",
      lastResearched: new Date().toISOString(),
      evidenceCoverage: sources.length ? "Google Search citations returned; manually verify each claim." : "No citations returned; provider-specific claims are unverified.",
      verifiedNote: "AI-assisted public-web research. Google Search citations are shown where returned. No provider console login, OAuth app creation, credential exchange, or live OAuth flow was performed. Confirm current provider requirements before production use.",
      generated: true,
      createdAt: new Date().toISOString()
    };
  } catch (error) {
    if (error.name === "AbortError") {
      const timeout = new Error("Research took too long. Please retry.");
      timeout.status = 504;
      throw timeout;
    }
    if (!error.status) error.status = 502;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

app.get("/api/health", async (_req, res) => {
  res.json({
    ok: true,
    service: "OAuth Setup Copilot",
    mode: "ai-research",
    aiEnabled: Boolean(process.env.GEMINI_API_KEY),
    databaseConfigured: Boolean(pool),
    authentication: false
  });
});

app.get("/api/apps", async (req, res) => {
  try {
    const { default: fs } = await import("node:fs/promises");
    const guides = JSON.parse(await fs.readFile(path.join(ROOT, "data", "guides.json"), "utf8"));
    const catalog = JSON.parse(await fs.readFile(path.join(ROOT, "data", "apps-catalog.json"), "utf8"));
    const entries = [...guides.map(g => ({ ...g, hasGuide: true })), ...catalog.filter(item => !guides.some(g => g.id === item.id)).map(item => ({ ...item, hasGuide: false, difficulty: "Research on demand" }))];
    const q = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "").trim().toLowerCase();
    const filtered = entries.filter(item => (!q || [item.name, item.provider, item.category].some(v => String(v || "").toLowerCase().includes(q))) && (!category || String(item.category || "").toLowerCase() === category)).slice(0, 100);
    res.json(filtered.map(({ id, name, provider, category, description, difficulty, hasGuide, website }) => ({ id, name, provider, category, description, difficulty, hasGuide, website })));
  } catch (error) {
    console.error("Library error:", error.message);
    res.status(500).json({ error: "Could not load the app library." });
  }
});

app.get("/api/guides/:id", async (req, res) => {
  try {
    if (pool && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) {
      const result = await pool.query("SELECT guide FROM guides WHERE id = $1", [req.params.id]);
      if (result.rowCount) return res.json(result.rows[0].guide);
    }
    const { default: fs } = await import("node:fs/promises");
    const guides = JSON.parse(await fs.readFile(path.join(ROOT, "data", "guides.json"), "utf8"));
    const guide = guides.find(item => item.id === req.params.id);
    if (!guide) return res.status(404).json({ error: "Guide not found." });
    res.json(guide);
  } catch (error) {
    console.error("Guide retrieval error:", error.message);
    res.status(500).json({ error: "Could not load this guide." });
  }
});

app.post("/api/feedback", async (req, res) => {
  const guideId = String(req.body?.guideId || "").trim();
  const type = String(req.body?.type || "");
  const details = String(req.body?.feedback || "").trim().slice(0, 2000);
  if (!guideId || !["incorrect", "outdated", "helpful"].includes(type)) return res.status(400).json({ error: "Choose a feedback type for this guide." });
  if (!pool) return res.status(503).json({ error: "Feedback storage is unavailable." });
  try {
    await pool.query("CREATE TABLE IF NOT EXISTS guide_feedback (id BIGSERIAL PRIMARY KEY, guide_id TEXT NOT NULL, feedback_type TEXT NOT NULL, details TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
    await pool.query("INSERT INTO guide_feedback (guide_id, feedback_type, details) VALUES ($1, $2, $3)", [guideId, type, details]);
    res.status(201).json({ ok: true });
  } catch (error) { console.error("Feedback save error:", error.message); res.status(500).json({ error: "Could not save feedback." }); }
});
app.post("/api/generate", generationLimit, async (req, res) => {
  const appName = String(req.body?.appName || "").trim();
  if (appName.length < 2 || appName.length > 160) {
    return res.status(400).json({ error: "Enter an app name or website (2–160 characters)." });
  }
  if (!pool) return res.status(503).json({ error: "Database is not configured. Add DATABASE_URL to Render Environment settings." });
  try {
    const guide = await researchApp(appName.replace(/[<>]/g, ""));
    await pool.query("INSERT INTO guides (id, app_name, guide) VALUES ($1, $2, $3::jsonb)", [guide.id, guide.name, JSON.stringify(guide)]);
    res.status(201).json(guide);
  } catch (error) {
    console.error("Research error:", error.message);
    res.status(error.status || 502).json({ error: error.message || "Could not research this app." });
  }
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(ROOT, "public", "index.html"));
});

initializeDatabase().then(() => {
  app.listen(PORT, "0.0.0.0", () => console.log(`OAuth Setup Copilot running on port ${PORT}`));
}).catch(error => {
  console.error("Database initialization failed:", error.message);
  process.exit(1);
});
