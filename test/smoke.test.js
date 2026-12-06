import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";

const port = 18765;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["server/index.js"], {
  env: { ...process.env, PORT: String(port), GEMINI_API_KEY: "", DATABASE_URL: "" },
  stdio: "ignore"
});

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(base + "/api/health"); if (r.ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("Test server did not start");
}

test("OAuth Setup Copilot smoke tests", async t => {
  try {
    await waitForServer();
    await t.test("health endpoint does not expose secrets", async () => {
      const r = await fetch(base + "/api/health");
      const body = await r.json();
      assert.equal(r.status, 200);
      assert.equal(body.ok, true);
      assert.equal(body.authentication, false);
      assert.equal("apiKey" in body, false);
      assert.equal("databaseUrl" in body, false);
    });
    await t.test("frontend is served", async () => {
      const r = await fetch(base + "/");
      assert.equal(r.status, 200);
      assert.match(await r.text(), /OAuth Setup Copilot|oauth copilot/i);
    });
    await t.test("catalogue contains exactly 100 entries", async () => {
      const r = await fetch(base + "/api/apps");
      const body = await r.json();
      assert.equal(r.status, 200);
      assert.equal(body.length, 100);
    });
    await t.test("sample Slack guide loads", async () => {
      const r = await fetch(base + "/api/guides/slack");
      assert.equal(r.status, 200);
      assert.equal((await r.json()).name, "Slack");
    });
    await t.test("unknown guide returns 404", async () => {
      const r = await fetch(base + "/api/guides/not-a-real-guide");
      assert.equal(r.status, 404);
    });
    await t.test("short app name is rejected", async () => {
      const r = await fetch(base + "/api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ appName: "x" }) });
      assert.equal(r.status, 400);
    });
    await t.test("valid generation without DB fails safely", async () => {
      const r = await fetch(base + "/api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ appName: "Notion" }) });
      assert.equal(r.status, 503);
      assert.match((await r.json()).error, /database/i);
    });
  } finally {
    server.kill("SIGTERM");
    await Promise.race([once(server, "exit"), new Promise(resolve => setTimeout(resolve, 1000))]);
  }
});
