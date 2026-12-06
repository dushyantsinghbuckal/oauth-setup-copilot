const $ = id => document.getElementById(id);
let guides = [], allApps = [];
async function api(url, options) { const r=await fetch(url,options); const d=await r.json(); if(!r.ok) throw new Error(d.error||"Request failed."); return d; }
function notice(message){ $("notice").textContent=message; $("notice").classList.remove("hidden"); }
function clearNotice(){ $("notice").classList.add("hidden"); }
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderApps(items){
 $("libraryCount").textContent=items.length;
 $("library").innerHTML=items.map(g=>`<button data-id="${esc(g.id)}" title="${esc(g.description)}">${g.hasGuide?"●":"○"} &nbsp; ${esc(g.name)} <small>${g.hasGuide?"Guide":"Research on demand"}</small></button>`).join("");
 $("cards").innerHTML=items.slice(0,9).map(g=>`<article class="app-card" data-id="${esc(g.id)}"><div class="app-icon">${esc(g.name.slice(0,1).toUpperCase())}</div><h3>${esc(g.name)}</h3><p>${esc(g.description)}</p><div class="meta"><span>${esc(g.category)}</span><span>${g.hasGuide?"Curated guide":"Research on demand"}</span></div></article>`).join("");
 document.querySelectorAll("#library button,.app-card").forEach(el=>el.addEventListener("click",()=>{const item=allApps.find(x=>x.id===el.dataset.id);if(item?.hasGuide)openGuide(item.id);else generateGuide(item?.name||el.dataset.id);}));
}
function applyFilters(){
 const q=$("librarySearch").value.trim().toLowerCase(), cat=$("categoryFilter").value;
 renderApps(allApps.filter(x=>(!q||[x.name,x.provider,x.category].some(v=>String(v||"").toLowerCase().includes(q)))&&(!cat||x.category===cat)));
}
async function loadLibrary(){
 allApps=await api("/api/apps");
 guides=allApps.filter(x=>x.hasGuide);
 const categories=[...new Set(allApps.map(x=>x.category))].sort();
 $("categoryFilter").innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
 renderApps(allApps);
}
function guideMarkup(g){
 const steps=(g.steps||[]).map((s,i)=>`<div class="step"><strong>${i+1}. ${esc(s.title)}</strong><p>${esc(s.detail)}</p>${s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open documentation ↗</a>`:""}</div>`).join("");
 const sources=(g.sources||[]).map(s=>`<div class="source"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><small> · ${esc(s.evidence||"Search citation; verify relevance")}</small></div>`).join("");
 const ul=arr=>(arr||[]).map(x=>`<li>${esc(x)}</li>`).join("");
 return `<div class="guide-head"><div><p class="kicker">${esc(g.provider)} · ${esc(g.category)}</p><h2>${esc(g.name)} OAuth setup guide</h2><p class="note">${esc(g.description)}</p></div><span class="pill">${esc(g.difficulty)}</span></div>
 <div class="stats"><div class="stat"><small>Active setup effort</small><strong>${esc(g.activeMinutes)}</strong></div><div class="stat"><small>Approval waiting</small><strong>${esc(g.approvalWait)}</strong></div><div class="stat"><small>OAuth support</small><strong>${esc(g.oauthSupport||"Not confirmed")}</strong></div></div>
 <p class="note"><strong>Research confidence:</strong> ${esc(g.confidence||"Curated sample; check linked official docs")} · <strong>Last researched:</strong> ${esc(g.lastResearched?new Date(g.lastResearched).toLocaleString():"Sample guide; date not recorded")}</p>
 <p class="note"><strong>Evidence coverage:</strong> ${esc(g.evidenceCoverage||"Curated sample guidance; source claims should be checked manually.")}</p>
 <h3>Setup steps</h3><div class="steps">${steps||"<p>Not confirmed.</p>"}</div>
 <h3>What the agent can do</h3><ul>${ul(g.agentCan||["Research public docs, summarize and organize setup information."])}</ul>
 <h3>What the developer must do</h3><ul>${ul(g.developerMust||["Create the OAuth app, approve permissions, configure callback URLs, protect secrets, and test the live flow."])}</ul>
 <h3>Potential blockers</h3><ul>${ul(g.blockers)}</ul><h3>Suggested scopes</h3><ul>${ul(g.scopes)}</ul>
 <h3>Research evidence</h3><p class="note"><strong>Reviewed:</strong> ${ul(g.tested)||"Public documentation only; see source links."}</p><p class="note"><strong>Not tested:</strong> ${ul(g.notTested)||"No provider-console or live OAuth flow."}</p><p class="note"><strong>Uncertainties:</strong> ${ul(g.uncertainties)||"Confirm current provider policies."}</p>
 <h3>Sources</h3>${sources||'<p class="note">No citations returned. Treat provider-specific details as unverified.</p>'}
 <p class="note"><strong>Evidence note:</strong> ${esc(g.verifiedNote)}</p>
 <div class="guide-actions"><button id="copyLink">Copy share link</button><button id="reportIncorrect">Report incorrect/outdated</button><button id="closeGuide">Close guide</button></div>
 <div id="feedbackPanel" class="feedback-panel hidden"><select id="feedbackType"><option value="incorrect">Incorrect information</option><option value="outdated">Outdated information</option><option value="helpful">Helpful guide</option></select><textarea id="feedbackDetails" placeholder="What should be corrected? (optional)"></textarea><button id="sendFeedback">Submit feedback</button></div>`;
}
function showGuide(g){
 const panel=$("guidePanel"); panel.innerHTML=guideMarkup(g); panel.classList.remove("hidden"); panel.scrollIntoView({behavior:"smooth",block:"start"});
 history.replaceState(null,"",`?guide=${encodeURIComponent(g.id)}`);
 $("copyLink").onclick=async()=>{const link=location.href;try{await navigator.clipboard.writeText(link);$("copyLink").textContent="Link copied";}catch{prompt("Copy share link:",link);}};
 $("closeGuide").onclick=()=>{panel.classList.add("hidden");history.replaceState(null,"",location.pathname);};
 $("reportIncorrect").onclick=()=> $("feedbackPanel").classList.toggle("hidden");
 $("sendFeedback").onclick=async()=>{try{await api("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({guideId:g.id,type:$("feedbackType").value,feedback:$("feedbackDetails").value})});$("feedbackPanel").innerHTML="<p>Thank you. Your feedback was saved.</p>";}catch(e){notice(e.message);}};
}
async function openGuide(id){try{showGuide(await api("/api/guides/"+encodeURIComponent(id)));}catch(e){notice(e.message);}}
async function generateGuide(appName){
 if(!appName)return;clearNotice();const btn=$("searchForm").querySelector("button");btn.disabled=true;btn.textContent="Researching sources…";
 try{const g=await api("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({appName})});showGuide(g);notice("Research complete. Check the citations and uncertainty notes; public-web research is not a live OAuth test.");}
 catch(e){notice(e.message);}finally{btn.disabled=false;btn.textContent="Generate guide ↗";}
}
$("searchForm").addEventListener("submit",e=>{e.preventDefault();const q=$("appName").value.trim();if(q.length<2)return notice("Enter at least two characters.");const known=allApps.find(x=>x.name.toLowerCase()===q.toLowerCase());if(known?.hasGuide)return openGuide(known.id);generateGuide(q);});
$("librarySearch").addEventListener("input",applyFilters);$("categoryFilter").addEventListener("change",applyFilters);
$("discoverBtn").addEventListener("click",()=>{$("guidePanel").classList.add("hidden");$("appName").focus();window.scrollTo({top:0,behavior:"smooth"});});
(async()=>{try{await loadLibrary();const id=new URLSearchParams(location.search).get("guide");if(id)openGuide(id);}catch(e){notice(e.message);}})();
