const $ = (id) => document.getElementById(id);
let guides = [];

async function api(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function showNotice(message) {
  $("notice").textContent = message;
  $("notice").classList.remove("hidden");
}
function hideNotice() { $("notice").classList.add("hidden"); }
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
}
function renderCards(items) {
  $("cards").innerHTML = items.map(g => `
    <article class="app-card" data-id="${escapeHtml(g.id)}">
      <div class="app-icon">${escapeHtml(g.name.slice(0,1).toUpperCase())}</div>
      <h3>${escapeHtml(g.name)}</h3>
      <p>${escapeHtml(g.description)}</p>
      <div class="meta"><span>${escapeHtml(g.category)}</span><span>${escapeHtml(g.difficulty)}</span></div>
    </article>`).join("");
  document.querySelectorAll(".app-card").forEach(card => card.addEventListener("click", () => openGuide(card.dataset.id)));
}
function renderLibrary(items) {
  $("libraryCount").textContent = items.length;
  $("library").innerHTML = items.map(g => `<button data-id="${escapeHtml(g.id)}">◉ &nbsp; ${escapeHtml(g.name)}</button>`).join("");
  document.querySelectorAll("#library button").forEach(btn => btn.addEventListener("click", () => openGuide(btn.dataset.id)));
}
async function loadLibrary() {
  guides = await api("/api/apps");
  renderCards(guides);
  renderLibrary(guides);
}
async function openGuide(id) {
  try {
    const g = await api(`/api/guides/${encodeURIComponent(id)}`);
    const panel = $("guidePanel");
    const steps = (g.steps || []).map((s,i) => `<div class="step"><strong>${i+1}. ${escapeHtml(s.title)}</strong><p>${escapeHtml(s.detail)}</p>${s.url ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">Open documentation ↗</a>` : ""}</div>`).join("");
    const sources = (g.sources || []).map(s => `<div class="source"><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)} ↗</a></div>`).join("");
    panel.innerHTML = `
      <div class="guide-head"><div><p class="kicker">${escapeHtml(g.provider)} · ${escapeHtml(g.category)}</p><h2>${escapeHtml(g.name)} OAuth setup guide</h2><p class="note">${escapeHtml(g.description)}</p></div><span class="pill">${escapeHtml(g.difficulty)}</span></div>
      <div class="stats">
        <div class="stat"><small>Active setup effort</small><strong>${escapeHtml(g.activeMinutes)}</strong></div>
        <div class="stat"><small>Approval waiting</small><strong>${escapeHtml(g.approvalWait)}</strong></div>
        <div class="stat"><small>OAuth support</small><strong>${escapeHtml(g.oauthSupport || "Not confirmed")}</strong></div>
      </div>
      <h3>Setup steps</h3><div class="steps">${steps}</div>
      <h3>Potential blockers</h3><ul>${(g.blockers||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul>
      <h3>Suggested scopes</h3><ul>${(g.scopes||[]).map(x=>`<li><code>${escapeHtml(x)}</code></li>`).join("")}</ul>
      <h3>Sources</h3>${sources || '<p class="note">No sources attached to this demo investigation draft.</p>'}
      <p class="note"><strong>Evidence note:</strong> ${escapeHtml(g.verifiedNote)}</p>
      <div class="guide-actions"><button id="copyLink">Copy share link</button><button id="closeGuide">Close guide</button></div>`;
    panel.classList.remove("hidden");
    panel.scrollIntoView({behavior:"smooth",block:"start"});
    history.replaceState(null,"",`?guide=${encodeURIComponent(g.id)}`);
    $("copyLink").addEventListener("click", async () => {
      const link = location.href;
      try { await navigator.clipboard.writeText(link); $("copyLink").textContent = "Link copied"; }
      catch { prompt("Copy this share link:", link); }
    });
    $("closeGuide").addEventListener("click", () => { panel.classList.add("hidden"); history.replaceState(null,"",location.pathname); });
  } catch (error) { showNotice(error.message); }
}
$("searchForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  hideNotice();
  const appName = $("appName").value.trim();
  if (appName.length < 2) return showNotice("Enter at least two characters.");
  const known = guides.find(g => g.name.toLowerCase() === appName.toLowerCase() || g.id === appName.toLowerCase());
  if (known) return openGuide(known.id);
  const button = $("searchForm").querySelector("button");
  button.disabled = true; button.textContent = "Preparing draft…";
  try {
    const draft = await api("/api/generate", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({appName})
    });
    await openGeneratedDraft(draft);
  } catch (error) { showNotice(error.message); }
  finally { button.disabled = false; button.textContent = "Generate guide ↗"; }
});
async function openGeneratedDraft(g) {
  const panel = $("guidePanel");
  const steps = g.steps.map((s,i)=>`<div class="step"><strong>${i+1}. ${escapeHtml(s.title)}</strong><p>${escapeHtml(s.detail)}</p></div>`).join("");
  panel.innerHTML = `<div class="guide-head"><div><p class="kicker">DEMO INVESTIGATION DRAFT</p><h2>${escapeHtml(g.name)}</h2><p class="note">${escapeHtml(g.description)}</p></div><span class="pill">Unverified</span></div>
  <div class="stats"><div class="stat"><small>Active setup effort</small><strong>${escapeHtml(g.activeMinutes)}</strong></div><div class="stat"><small>Approval wait</small><strong>${escapeHtml(g.approvalWait)}</strong></div><div class="stat"><small>OAuth support</small><strong>${escapeHtml(g.oauthSupport)}</strong></div></div>
  <h3>Research checklist</h3><div class="steps">${steps}</div><h3>Potential blockers</h3><ul>${g.blockers.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul>
  <p class="note"><strong>Important:</strong> ${escapeHtml(g.verifiedNote)}</p>
  <div class="guide-actions"><button id="copyDraft">Copy draft text</button><button id="closeGuide">Close guide</button></div>`;
  panel.classList.remove("hidden"); panel.scrollIntoView({behavior:"smooth",block:"start"});
  history.replaceState(null,"",`?guide=${encodeURIComponent(g.id)}`);
  $("copyDraft").addEventListener("click", async()=>{const text=`${g.name}\n${g.verifiedNote}\n\n`+g.steps.map((s,i)=>`${i+1}. ${s.title}\n${s.detail}`).join("\n\n");try{await navigator.clipboard.writeText(text);$("copyDraft").textContent="Draft copied";}catch{prompt("Copy draft:",text);}});
  $("closeGuide").addEventListener("click",()=>{panel.classList.add("hidden");history.replaceState(null,"",location.pathname);});
}
$("discoverBtn").addEventListener("click",()=>{ $("guidePanel").classList.add("hidden"); $("appName").focus(); window.scrollTo({top:0,behavior:"smooth"}); });
(async()=>{try{await loadLibrary();const id=new URLSearchParams(location.search).get("guide");if(id){if(guides.some(g=>g.id===id))openGuide(id);}}catch(e){showNotice(e.message);}})();