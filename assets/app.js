/* Hisaab · AI Video Cost Studio — app logic
   All state persists in localStorage. Defaults = July 2026 research prices. */
(() => {
"use strict";

/* ── defaults ─────────────────────────────────────────────── */
/* Bump RATECARD_VERSION whenever the researched prices below change.
   On the next visit every browser replaces its researched rows with
   these figures, keeping any models the user added and all their
   quotes, packages and settings. */
const RATECARD_VERSION = "2026-07-25";
const DEFAULT_MODELS = [
  {id:"seedance15", name:"Seedance 1.5 Pro",           tier:"1080p · audio + lip-sync",        usd:0.023, basis:"est"},
  {id:"wan26",      name:"Wan 2.6",                    tier:"1080p · audio",                   usd:0.040, basis:"est"},
  {id:"pika720",    name:"Pika 2.5 (720p)",            tier:"no audio · no API",               usd:0.046, basis:"sub"},
  {id:"veolite",    name:"Veo 3.1 Lite (720p)",        tier:"audio included",                  usd:0.050, basis:"api"},
  {id:"gen4turbo",  name:"Runway Gen-4 Turbo (720p)",  tier:"no audio",                        usd:0.050, basis:"api"},
  {id:"viduq3t",    name:"Vidu Q3 Turbo (720p)",       tier:"audio separate",                  usd:0.050, basis:"api"},
  {id:"ray720",     name:"Luma Ray3.2 (720p)",         tier:"audio layered",                   usd:0.060, basis:"api"},
  {id:"hunyuan",    name:"Hunyuan Video 1.5 (480p)",   tier:"no audio · open weights",         usd:0.075, basis:"est"},
  {id:"hailuo",     name:"Hailuo 2.3 (1080p)",         tier:"no audio · 6 s clips",            usd:0.080, basis:"est"},
  {id:"kling",      name:"Kling 3.0 Standard (720p)",  tier:"native 4K available",             usd:0.084, basis:"api"},
  {id:"pika1080",   name:"Pika 2.5 (1080p)",           tier:"no audio · no API",               usd:0.091, basis:"sub"},
  {id:"veofast",    name:"Veo 3.1 Fast (720p)",        tier:"audio · $0.12 @1080p",            usd:0.100, basis:"api"},
  {id:"sora2",      name:"Sora 2 (720p)",              tier:"audio included",                  usd:0.100, basis:"api", dead:true},
  {id:"wan27",      name:"Wan 2.7 (1080p)",            tier:"audio included",                  usd:0.100, basis:"est"},
  {id:"gen45",      name:"Runway Gen-4.5",             tier:"audio · best physics",            usd:0.120, basis:"api"},
  {id:"viduq3p",    name:"Vidu Q3 Pro (1080p)",        tier:"character consistency",           usd:0.120, basis:"api"},
  {id:"klingpro",   name:"Kling 3.0 Pro + audio",      tier:"native audio",                    usd:0.140, basis:"api"},
  {id:"seedancecn", name:"Seedance 2.0 (official CN)", tier:"~¥1/sec Volcano Engine",          usd:0.140, basis:"api"},
  {id:"ray1080",    name:"Luma Ray3.2 (1080p)",        tier:"HDR available",                   usd:0.240, basis:"api"},
  {id:"sora2pro",   name:"Sora 2 Pro (720p)",          tier:"$0.70 @1080p",                    usd:0.300, basis:"api", dead:true},
  {id:"seedance20", name:"Seedance 2.0 (720p, fal)",   tier:"audio · $0.68 @1080p",            usd:0.300, basis:"est"},
  {id:"veostd",     name:"Veo 3.1 Standard (1080p)",   tier:"audio included",                  usd:0.400, basis:"api"},
  {id:"veostd4k",   name:"Veo 3.1 Standard (4K)",      tier:"audio included",                  usd:0.600, basis:"api"},
];
const DEFAULT_SETTINGS = {fx:96.60, attempts:8, margin:60, agency:"", round:500, fxAuto:true, fxAt:0};
/* A document is either a one-off project quote or a monthly retainer.
   Both share line items and the same cost engine; they differ only in
   which way the pricing is solved (margin → price, or price → margin). */
const DEFAULT_DOCS = [
  {id:"doc-project", type:"project", name:"Diwali campaign", client:"", title:"Diwali campaign — reel set",
   mode:"margin", margin:60, price:0, gst:18, items:[
     {label:"Hero brand film", modelId:"klingpro", secs:60, qty:1, labour:12000},
     {label:"Social cutdowns (reels)", modelId:"seedance15", secs:30, qty:4, labour:4000},
   ]},
  {id:"doc-starter", type:"retainer", name:"Starter", client:"", title:"4 × 30 s reels / month",
   mode:"price", margin:60, price:75000, gst:18, items:[
     {label:"Instagram reels", modelId:"seedance15", secs:30, qty:4, labour:20000},
   ]},
  {id:"doc-growth", type:"retainer", name:"Growth", client:"", title:"8 reels + 2 × 1-min videos / month",
   mode:"price", margin:60, price:175000, gst:18, items:[
     {label:"Instagram reels", modelId:"seedance15", secs:30, qty:8, labour:30000},
     {label:"Brand videos", modelId:"klingpro", secs:60, qty:2, labour:20000},
   ]},
  {id:"doc-scale", type:"retainer", name:"Scale", client:"", title:"20 mixed videos ≈ 14 finished min / month",
   mode:"price", margin:60, price:375000, gst:18, items:[
     {label:"Social reels", modelId:"seedance15", secs:30, qty:12, labour:40000},
     {label:"Brand videos", modelId:"klingpro", secs:60, qty:6, labour:40000},
     {label:"Hero film", modelId:"veofast", secs:120, qty:1, labour:20000},
   ]},
];
const BASIS = {api:["api","API"], sub:["sub","Sub"], est:["est","3rd-party"]};

/* Deliverable presets — picking one fills length, quantity and typical labour. */
const PRESETS = [
  {label:"Instagram Reel (30 s)",        secs:30,  qty:1, labour:6000},
  {label:"Instagram Reel set (4 × 30 s)",secs:30,  qty:4, labour:18000},
  {label:"YouTube Shorts (60 s)",        secs:60,  qty:1, labour:9000},
  {label:"YouTube pre-roll ad (15 s)",   secs:15,  qty:1, labour:6000},
  {label:"YouTube ad (30 s)",            secs:30,  qty:1, labour:9000},
  {label:"Product commercial (30 s)",    secs:30,  qty:1, labour:14000},
  {label:"Product demo (60 s)",          secs:60,  qty:1, labour:18000},
  {label:"Brand film (60 s)",            secs:60,  qty:1, labour:22000},
  {label:"Cinematic brand film (90 s)",  secs:90,  qty:1, labour:35000},
  {label:"Explainer video (2 min)",      secs:120, qty:1, labour:30000},
  {label:"Testimonial / UGC (45 s)",     secs:45,  qty:1, labour:10000},
  {label:"Social cutdowns (3 × 15 s)",   secs:15,  qty:3, labour:6000},
];

/* ── storage ──────────────────────────────────────────────── */
const store = {
  get(k, fb){
    try{
      const v = localStorage.getItem("hisaab:"+k);
      if(!v) return structuredClone(fb);
      const parsed = JSON.parse(v);
      // merge over defaults so new settings keys reach older saved data
      if(!Array.isArray(fb) && typeof fb === "object" && parsed && typeof parsed === "object")
        return Object.assign(structuredClone(fb), parsed);
      return parsed;
    }catch(e){ return structuredClone(fb); }
  },
  raw(k){ try{ const v = localStorage.getItem("hisaab:"+k); return v ? JSON.parse(v) : null; }catch(e){ return null; } },
  set(k, v){ try{ localStorage.setItem("hisaab:"+k, JSON.stringify(v)); }catch(e){} },
  wipe(){ Object.keys(localStorage).filter(k=>k.startsWith("hisaab:")).forEach(k=>localStorage.removeItem(k)); }
};
let S      = store.get("settings", DEFAULT_SETTINGS);
let MODELS = store.get("models",   DEFAULT_MODELS);
let DOCS   = store.get("docs", []);
let activeId = store.get("activeDoc", "");

/* Migrate the old separate quote + packages storage into one doc list. */
if(!DOCS.length){
  const oldQ = store.raw("quote"), oldP = store.raw("packs");
  if(oldQ || oldP){
    DOCS = [];
    if(oldQ) DOCS.push({
      id:"doc-"+Math.random().toString(36).slice(2,8), type:"project",
      name: oldQ.title || oldQ.client || "Project quote", client: oldQ.client || "", title: oldQ.title || "",
      mode:"margin", margin: oldQ.margin ?? 60, price:0, gst: oldQ.gst ?? 18, items: oldQ.items || []
    });
    (oldP || []).forEach(p => DOCS.push({
      id:"doc-"+Math.random().toString(36).slice(2,8), type:"retainer",
      name: p.name || "Retainer", client:"", title: p.desc || "",
      mode:"price", margin:60, price: p.price || 0, gst:18,
      items:[{label: p.desc || p.name || "Monthly deliverables", modelId: p.modelId,
              secs: p.secs || 60, qty:1, labour: p.labour || 0}]
    }));
  } else {
    DOCS = structuredClone(DEFAULT_DOCS);
  }
}
if(!DOCS.some(d => d.id === activeId)) activeId = DOCS[0] ? DOCS[0].id : "";

const saveAll = () => {
  store.set("settings",S); store.set("models",MODELS); store.set("docs",DOCS);
  store.set("activeDoc",activeId); store.set("modelsVersion", RATECARD_VERSION);
};
const activeDoc = () => DOCS.find(d => d.id === activeId) || DOCS[0];

/* Ship new researched prices: replace the built-in rows with the current
   defaults, keep models the user added, leave everything else alone. */
let ratecardUpdated = false;
if(store.get("modelsVersion", "") !== RATECARD_VERSION){
  const mine = MODELS.filter(m => m.custom);
  ratecardUpdated = store.get("modelsVersion", "") !== "";
  MODELS = structuredClone(DEFAULT_MODELS).concat(mine);
  store.set("models", MODELS);
  store.set("modelsVersion", RATECARD_VERSION);
}

/* ── helpers ──────────────────────────────────────────────── */
const $ = id => document.getElementById(id);
const el = (tag, attrs={}, html="") => { const n = document.createElement(tag); Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v)); n.innerHTML = html; return n; };
const nfInr = new Intl.NumberFormat("en-IN",{maximumFractionDigits:0});
const nf2   = new Intl.NumberFormat("en-IN",{minimumFractionDigits:2, maximumFractionDigits:2});
const inr   = v => "₹" + nfInr.format(Math.round(v));
const inrRound = v => "₹" + nfInr.format(Math.round(v / (S.round||1)) * (S.round||1));
const modelById = id => MODELS.find(m=>m.id===id) || MODELS[0];
const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const fmtLen = secs => secs % 60 === 0 && secs >= 60 ? (secs/60)+" min" : secs+" s";
const rateInr = m => m.usd * S.fx;                       // ₹ per generated second
const effRate = m => rateInr(m) * S.attempts;            // ₹ per approved second at default attempts
const debounceSave = (()=>{ let t; return ()=>{ clearTimeout(t); t = setTimeout(saveAll, 250); }; })();

/* ── live exchange rate (daily) ───────────────────────────── */
const FX_API = "https://open.er-api.com/v6/latest/USD";
const DAY_MS = 24*60*60*1000;
function fxStatus(){
  if(!S.fxAuto) return "manual rate";
  if(!S.fxAt) return "live rate pending…";
  const d = new Date(S.fxAt);
  return "live rate · updated " + d.toLocaleDateString("en-IN",{day:"numeric",month:"short"}) +
    " " + d.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
}
async function refreshFx(force){
  if(!S.fxAuto) return false;
  if(!force && Date.now() - (S.fxAt||0) < DAY_MS) return false;
  try{
    const res = await fetch(FX_API);
    const j = await res.json();
    const rate = j && j.rates && Number(j.rates.INR);
    if(rate > 0){
      S.fx = Math.round(rate*100)/100;
      S.fxAt = Date.now();
      saveAll(); renderAll();
      if(!$("drawer").hidden) syncSettingsForm();
      return true;
    }
  }catch(e){ /* offline or API down — keep last saved rate */ }
  return false;
}
let fxNote = "", fxBusy = false;
async function manualFx(){
  if(fxBusy) return;
  fxBusy = true; fxNote = "checking…"; renderRibbon();
  const ok = await refreshFx(true);
  fxBusy = false;
  fxNote = ok ? "rate updated ✓" : "couldn’t reach rate service — keeping last rate";
  renderRibbon();
  setTimeout(()=>{ fxNote = ""; renderRibbon(); }, 3500);
}
$("fxRibbon").addEventListener("click", e=>{ if(e.target.id === "fxNow") manualFx(); });

/* ── tabs ─────────────────────────────────────────────────── */
document.querySelectorAll(".tab[data-tab]").forEach(b=>{
  b.addEventListener("click", ()=>{
    document.querySelectorAll(".tab[data-tab]").forEach(x=>{ x.classList.remove("on"); x.setAttribute("aria-selected","false"); });
    document.querySelectorAll(".tabpane").forEach(x=>x.classList.remove("on"));
    b.classList.add("on"); b.setAttribute("aria-selected","true");
    $("tab-"+b.dataset.tab).classList.add("on");
  });
});

/* ── settings drawer ──────────────────────────────────────── */
const openDrawer = v => { $("drawer").hidden = !v; $("drawerScrim").hidden = !v; };
$("settingsBtn").addEventListener("click", ()=>{ syncSettingsForm(); openDrawer(true); });
$("drawerClose").addEventListener("click", ()=>openDrawer(false));
$("drawerScrim").addEventListener("click", ()=>openDrawer(false));
function syncSettingsForm(){
  $("sAgency").value = S.agency; $("sFx").value = S.fx; $("sAttempts").value = S.attempts;
  $("sMargin").value = S.margin; $("sRound").value = String(S.round);
  $("sFxAuto").checked = !!S.fxAuto; $("sFxHint").textContent = fxStatus() + " · source: open.er-api.com";
}
["sAgency","sFx","sAttempts","sMargin","sRound"].forEach(id=>{
  $(id).addEventListener("input", ()=>{
    S.agency = $("sAgency").value.trim();
    const fxTyped = Math.max(1, parseFloat($("sFx").value) || 96.60);
    if(id === "sFx" && fxTyped !== S.fx){ S.fxAuto = false; $("sFxAuto").checked = false; $("sFxHint").textContent = fxStatus(); }
    S.fx = fxTyped;
    S.attempts = Math.max(1, parseInt($("sAttempts").value) || 8);
    S.margin = Math.min(95, Math.max(0, parseFloat($("sMargin").value) || 0));
    S.round = parseInt($("sRound").value) || 1;
    debounceSave(); renderAll();
  });
});
$("sFxAuto").addEventListener("change", ()=>{
  S.fxAuto = $("sFxAuto").checked;
  debounceSave();
  $("sFxHint").textContent = fxStatus() + " · source: open.er-api.com";
  if(S.fxAuto) refreshFx(true);
});
$("sWipe").addEventListener("click", ()=>{
  if(!confirm("Erase all saved data (settings, rate card, quotes and retainers) and restore July 2026 defaults?")) return;
  store.wipe();
  S = structuredClone(DEFAULT_SETTINGS); MODELS = structuredClone(DEFAULT_MODELS);
  DOCS = structuredClone(DEFAULT_DOCS); activeId = DOCS[0].id;
  syncSettingsForm(); renderAll(); refreshFx(true);
});

/* ── ribbon ───────────────────────────────────────────────── */
function renderRibbon(){
  $("fxRibbon").innerHTML =
    "Rate card researched <b>25 Jul 2026</b> · <b>₹" + nf2.format(S.fx) + "/USD</b> (" + fxStatus() + ")" +
    (S.fxAuto ? ' <button class="fx-now" id="fxNow"' + (fxBusy ? " disabled" : "") +
       ' title="Fetch the latest USD→INR rate now">Update now</button>' : "") +
    (fxNote ? ' <span class="fx-note">' + fxNote + "</span>" : "") +
    " · default <b>" + S.attempts + " attempts</b> per approved video · " + MODELS.length + " models loaded" +
    (S.agency ? " · " + esc(S.agency) : "");
}

/* ── calculator ───────────────────────────────────────────── */
const calcState = {modelId:"klingpro"};
function fillModelSelect(sel, chosenId){
  sel.innerHTML = "";
  MODELS.forEach(m=>{
    const o = el("option",{value:m.id});
    o.textContent = m.name + " — $" + m.usd.toFixed(3) + "/s" + (m.dead ? " ⚠" : "");
    if(m.id === chosenId) o.selected = true;
    sel.appendChild(o);
  });
}
function calcSecs(){
  const v = parseFloat($("cDur").value) || 0;
  return Math.max(0, v * parseFloat($("cDurUnit").value));
}
function renderCalc(){
  fillModelSelect($("cModel"), calcState.modelId);
  $("cAttempts").value = S.attempts;
  runCalc();
}
function runCalc(){
  const main = modelById($("cModel").value || calcState.modelId);
  calcState.modelId = main.id;
  const secs = calcSecs();
  const qty = Math.max(1, parseInt($("cQty").value) || 1);
  const attempts = Math.max(1, parseInt($("cAttempts").value) || 1);
  if(attempts !== S.attempts){ S.attempts = attempts; debounceSave(); renderRibbon(); $("qAttemptsNote").textContent = " ("+S.attempts+")"; }

  const one = rateInr(main) * secs * qty;
  const retry = one * attempts;
  const perSec = secs > 0 ? retry / (secs*qty) : 0;

  $("rOne").textContent = inr(one);
  $("rOneS").textContent = "₹" + nf2.format(rateInr(main)) + "/sec · " + (BASIS[main.basis]||BASIS.est)[1] +
    (qty > 1 ? " · " + qty + " videos" : "");
  $("rRetry").textContent = inr(retry);
  $("rRetryS").textContent = attempts + " attempts on " + main.name.replace(/\s*\(.*/,"");
  $("rPerSec").textContent = "₹" + nf2.format(perSec);
  $("cModelHint").textContent = main.tier;
  $("rDead").hidden = !main.dead;

  renderCmpTable(main, secs, qty, attempts);
  document.querySelectorAll("#cChips .chip").forEach(c=>c.classList.toggle("on", +c.dataset.s === secs));
}
document.querySelectorAll("#cChips .chip").forEach(c=>{
  c.addEventListener("click", ()=>{
    const s = +c.dataset.s;
    if(s % 60 === 0 && s >= 60){ $("cDur").value = s/60; $("cDurUnit").value = "60"; }
    else { $("cDur").value = s; $("cDurUnit").value = "1"; }
    runCalc();
  });
});
["cModel","cDur","cDurUnit","cAttempts","cQty"].forEach(id=>{
  $(id).addEventListener("input", runCalc); $(id).addEventListener("change", runCalc);
});

/* ── documents: project quotes + monthly retainers ────────── */
function itemAI(it){ const m = modelById(it.modelId); return rateInr(m) * S.attempts * it.secs * it.qty; }
function docTotals(d){
  const ai = d.items.reduce((a,it)=>a+itemAI(it),0);
  const labour = d.items.reduce((a,it)=>a+(it.labour||0),0);
  const cost = ai + labour;
  let price, margin;
  if(d.mode === "price"){
    price = Math.max(0, d.price||0);
    margin = price > 0 ? (price - cost) / price * 100 : -100;
  } else {
    margin = Math.min(95, Math.max(0, d.margin||0));
    price = cost / (1 - margin/100);
  }
  const gst = price * (d.gst||0)/100;
  return {ai, labour, cost, price, margin, gst, total:price+gst};
}
const perMonth = d => d.type === "retainer" ? " / month" : "";

/* the bar doubles as the document picker and the retainer menu */
function renderDocBar(){
  const bar = $("docBar"); bar.innerHTML = "";
  DOCS.forEach(d=>{
    const t = docTotals(d);
    const mClass = t.margin >= 50 ? "marg-ok" : t.margin >= 30 ? "marg-mid" : "marg-bad";
    const card = el("button", {class:"doc-card" + (d.id === activeId ? " on" : ""), type:"button"});
    card.innerHTML =
      '<span class="doc-type '+d.type+'">'+(d.type === "retainer" ? "Retainer" : "Project")+'</span>'+
      '<span class="doc-name">'+esc(d.name || "Untitled")+'</span>'+
      '<span class="doc-price">'+inrRound(t.price)+'<small>'+perMonth(d)+'</small></span>'+
      '<span class="doc-margin '+mClass+'">'+Math.round(t.margin)+'% margin</span>';
    card.addEventListener("click", ()=>{ activeId = d.id; saveAll(); renderDocs(); });
    bar.appendChild(card);
  });
  const add = el("div",{class:"doc-add"});
  add.innerHTML = '<button class="btn small" id="docNewProject">+ Project quote</button>'+
                  '<button class="btn small" id="docNewRetainer">+ Retainer</button>';
  bar.appendChild(add);
  add.querySelector("#docNewProject").addEventListener("click", ()=>newDoc("project"));
  add.querySelector("#docNewRetainer").addEventListener("click", ()=>newDoc("retainer"));
}
function newDoc(type){
  const d = {
    id:"doc-"+Math.random().toString(36).slice(2,8), type,
    name: type === "retainer" ? "New retainer" : "New quote", client:"", title:"",
    mode: type === "retainer" ? "price" : "margin",
    margin: S.margin, price: type === "retainer" ? 100000 : 0, gst:18,
    items:[{label:"New deliverable", modelId:calcState.modelId, secs:30, qty:1, labour:5000}]
  };
  DOCS.push(d); activeId = d.id; saveAll(); renderDocs();
  $("qName").focus();
}
$("qDelete").addEventListener("click", ()=>{
  if(DOCS.length <= 1) return alert("Keep at least one document.");
  const d = activeDoc();
  if(!confirm('Delete "'+(d.name||"Untitled")+'"? This cannot be undone.')) return;
  DOCS = DOCS.filter(x => x.id !== d.id);
  activeId = DOCS[0].id; saveAll(); renderDocs();
});

function renderQuoteEditor(){
  const d = activeDoc();
  if(!d) return;
  $("qHeading").textContent = d.type === "retainer" ? "Retainer details" : "Quote details";
  $("qName").value = d.name || "";
  $("qClient").value = d.client || "";
  $("qTitle").value = d.title || "";
  $("qGst").value = String(d.gst);
  $("qMargin").value = Math.round(docTotals(d).margin);
  $("qPrice").value = Math.round(docTotals(d).price);
  $("qPriceUnit").textContent = d.type === "retainer" ? "per month, ex-GST" : "ex-GST";
  $("qModeMargin").checked = d.mode !== "price";
  $("qModePrice").checked = d.mode === "price";
  $("qMargin").disabled = d.mode === "price";
  $("qPrice").disabled = d.mode !== "price";
  $("qAttemptsNote").textContent = " ("+S.attempts+")";

  const host = $("qItems"); host.innerHTML = "";
  d.items.forEach((it, i)=>{
    const box = el("div",{class:"q-item"});
    box.innerHTML =
      '<div class="q-fields">'+
        '<div class="wide">'+(i===0?'<label>Deliverable</label>':'')+
          '<div class="preset-wrap">'+
            '<input type="text" data-f="label" value="'+esc(it.label)+'" placeholder="e.g. 30-sec product reel">'+
            '<select class="preset-pick" title="Fill from a preset deliverable" aria-label="Choose a preset deliverable">'+
              '<option value="">▾</option>'+
              PRESETS.map((p,pi)=>'<option value="'+pi+'">'+esc(p.label)+'</option>').join("")+
            '</select>'+
          '</div></div>'+
        '<div class="wide">'+(i===0?'<label>Model</label>':'')+'<select data-f="modelId"></select></div>'+
        '<div class="narrow">'+(i===0?'<label>Sec</label>':'')+'<input type="number" data-f="secs" value="'+it.secs+'" min="1" step="1" aria-label="Seconds"></div>'+
        '<div class="narrow">'+(i===0?'<label>Qty</label>':'')+'<input type="number" data-f="qty" value="'+it.qty+'" min="1" step="1" aria-label="Quantity"></div>'+
        '<div>'+(i===0?'<label>Labour ₹</label>':'')+'<input type="number" data-f="labour" value="'+it.labour+'" min="0" step="500" aria-label="Labour"></div>'+
        '<div>'+(i===0?'<label>AI cost</label>':'')+'<input type="number" value="'+Math.round(itemAI(it))+'" disabled aria-label="AI cost"></div>'+
        '<button class="del-btn" title="Remove item" aria-label="Remove item">✕</button>'+
      '</div>';
    box.querySelector(".preset-pick").addEventListener("change", e=>{
      const p = PRESETS[+e.target.value];
      if(!p) return;
      Object.assign(it, {label:p.label, secs:p.secs, qty:p.qty, labour:p.labour});
      saveAll(); renderDocs();
    });
    fillModelSelect(box.querySelector('select[data-f="modelId"]'), it.modelId);
    box.querySelectorAll("[data-f]").forEach(inp=>{
      inp.addEventListener("input", ()=>{
        const f = inp.dataset.f;
        it[f] = (f === "label" || f === "modelId") ? inp.value : Math.max(f==="labour"?0:1, parseFloat(inp.value)||0);
        debounceSave(); renderQuoteDoc(); renderDocBar();
        box.querySelector("input[disabled]").value = Math.round(itemAI(it));
        if(d.mode !== "price") $("qPrice").value = Math.round(docTotals(d).price);
        else $("qMargin").value = Math.round(docTotals(d).margin);
      });
    });
    box.querySelector(".del-btn").addEventListener("click", ()=>{
      if(d.items.length <= 1) return;
      d.items.splice(i,1); saveAll(); renderDocs();
    });
    host.appendChild(box);
  });
}
$("qAdd").addEventListener("click", ()=>{
  activeDoc().items.push({label:"New deliverable", modelId:calcState.modelId, secs:30, qty:1, labour:5000});
  saveAll(); renderDocs();
});
["qName","qClient","qTitle","qGst","qMargin","qPrice"].forEach(id=>{
  $(id).addEventListener("input", ()=>{
    const d = activeDoc();
    d.name = $("qName").value; d.client = $("qClient").value; d.title = $("qTitle").value;
    d.gst = parseFloat($("qGst").value)||0;
    // only the edited field writes price/margin — the other is a rounded
    // display of a precise stored value and must not be read back
    if(id === "qPrice") d.price = Math.max(0, parseFloat($("qPrice").value)||0);
    if(id === "qMargin") d.margin = Math.min(95, Math.max(0, parseFloat($("qMargin").value)||0));
    debounceSave(); renderQuoteDoc(); renderDocBar();
    const t = docTotals(d);
    if(id !== "qMargin") $("qMargin").value = Math.round(t.margin);
    if(id !== "qPrice")  $("qPrice").value  = Math.round(t.price);
  });
});
["qModeMargin","qModePrice"].forEach(id=>{
  $(id).addEventListener("change", ()=>{
    const d = activeDoc();
    const t = docTotals(d);
    // carry the exact figures across so switching mode never moves the price
    if($("qModePrice").checked){ d.mode = "price"; d.price = t.price; }
    else { d.mode = "margin"; d.margin = Math.min(95, Math.max(0, t.margin)); }
    saveAll(); renderDocs();
  });
});

function renderQuoteDoc(){
  const d = activeDoc();
  if(!d) return;
  const t = docTotals(d);
  const per = perMonth(d);
  $("qdAgency").textContent = S.agency || "Your Studio";
  $("qdSub").textContent = d.type === "retainer"
    ? "AI Video Production — Monthly Retainer" : "AI Video Production — Quotation";
  $("qdDate").textContent = new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"});
  $("qdRef").textContent = "Ref: HSB-" + new Date().toISOString().slice(2,10).replace(/-/g,"");
  $("qdClient").innerHTML = (d.client ? "To: <b>"+esc(d.client)+"</b>" : "To: <b>—</b>") +
    (d.title ? " · "+esc(d.title) : "");
  const tb = $("qdTable").querySelector("tbody"); tb.innerHTML = "";
  const costTotal = t.cost || 1;
  d.items.forEach(it=>{
    const m = modelById(it.modelId);
    const itemCost = itemAI(it) + (it.labour||0);
    const itemPrice = t.price * (itemCost / costTotal);
    tb.appendChild(el("tr",{},
      '<td><div class="d-label">'+esc(it.label||"Deliverable")+'</div><div class="d-sub">AI generation · '+esc(m.name)+'</div></td>'+
      '<td class="num">'+it.qty+'</td>'+
      '<td class="num">'+fmtLen(it.secs)+'</td>'+
      '<td class="num">'+inrRound(itemPrice)+'</td>'));
  });
  const lines = [
    ["Subtotal (ex-GST)"+per, inrRound(t.price)],
    [d.gst > 0 ? "GST @ "+d.gst+"% (SAC 998386)" : "GST — zero-rated export (LUT)", inrRound(t.gst)],
  ];
  $("qdTotals").innerHTML = lines.map(l=>'<div class="qd-line"><span>'+l[0]+'</span><span class="a">'+l[1]+'</span></div>').join("") +
    '<div class="qd-line grand"><span>Total payable'+per+'</span><span class="a">'+inrRound(t.total)+'</span></div>';
  $("qdNote").textContent = d.type === "retainer"
    ? "Billed monthly in advance. Includes 2 revision rounds per deliverable. Minimum 3-month term; 30 days' notice to cancel. "
    : "Includes 2 revision rounds. Additional re-briefs billed separately. Validity 30 days. ";
  $("qdGstNote").textContent = d.gst > 0
    ? "GST "+d.gst+"% under SAC 998386 (video production services)."
    : "Zero-rated export of services under LUT.";
  $("qInternal").innerHTML = "<b>Internal:</b> AI cost "+inr(t.ai)+" + labour "+inr(t.labour)+" = cost "+inr(t.cost)+per+
    " · gross profit "+inr(t.price - t.cost)+" ("+Math.round(t.margin)+"% margin) · not shown when printed.";
}
function renderDocs(){ renderDocBar(); renderQuoteEditor(); renderQuoteDoc(); }

$("qPrint").addEventListener("click", ()=>window.print());
$("qCopy").addEventListener("click", async ()=>{
  const d = activeDoc(), t = docTotals(d), per = perMonth(d);
  const lines = [
    (S.agency||"Your Studio")+" — "+(d.type === "retainer" ? "Monthly Retainer" : "AI Video Production Quote"),
    d.client ? "Client: "+d.client : "", d.title ? "Scope: "+d.title : "", "",
    ...d.items.map(it=>"• "+(it.label||"Deliverable")+" — "+it.qty+" × "+fmtLen(it.secs)+" ("+modelById(it.modelId).name+")"),
    "", "Subtotal (ex-GST)"+per+": "+inrRound(t.price),
    d.gst>0 ? "GST @"+d.gst+"%: "+inrRound(t.gst) : "GST: zero-rated (export)",
    "Total payable"+per+": "+inrRound(t.total),
  ].filter(Boolean);
  try{ await navigator.clipboard.writeText(lines.join("\n")); $("qCopy").textContent = "Copied ✓"; }
  catch(e){ $("qCopy").textContent = "Copy failed"; }
  setTimeout(()=>$("qCopy").textContent = "Copy summary", 1600);
});

/* ── model table: rate card + live costs in one ───────────── */
let addingModel = false;
function renderCmpTable(main, secs, qty, attempts){
  const tb = $("cmpTable").querySelector("tbody");
  if(addingModel && tb.querySelector("tr.m-add")) return;   // don't clobber a half-typed entry
  tb.innerHTML = "";

  if(addingModel){
    const tr = el("tr",{class:"m-add"});
    tr.innerHTML =
      '<td><input type="text" id="naName" placeholder="Model name" aria-label="Model name"></td>'+
      '<td><input type="text" id="naTier" placeholder="Tier / notes" aria-label="Tier notes"></td>'+
      '<td><select id="naBasis" aria-label="Price basis">'+
        '<option value="api">Official API</option>'+
        '<option value="sub">Subscription equiv.</option>'+
        '<option value="est" selected>3rd-party / estimate</option>'+
      '</select></td>'+
      '<td class="num"><input type="number" id="naUsd" value="0.05" min="0" step="0.001" aria-label="USD per second"></td>'+
      '<td class="num" id="naInr">₹'+nf2.format(0.05*S.fx)+'</td>'+
      '<td class="m-add-actions"><button class="btn small" id="naSave">Add</button>'+
        '<button class="del-btn" id="naCancel" title="Cancel" aria-label="Cancel">✕</button></td>';
    tb.appendChild(tr);
    const usd = tr.querySelector("#naUsd");
    usd.addEventListener("input", ()=>{
      tr.querySelector("#naInr").textContent = "₹" + nf2.format(Math.max(0, parseFloat(usd.value)||0) * S.fx);
    });
    tr.querySelector("#naSave").addEventListener("click", ()=>{
      const name = tr.querySelector("#naName").value.trim();
      if(!name) return tr.querySelector("#naName").focus();
      MODELS.push({
        id:"custom-"+Math.random().toString(36).slice(2,8),
        name, tier: tr.querySelector("#naTier").value.trim() || "—",
        usd: Math.max(0, parseFloat(usd.value)||0),
        basis: tr.querySelector("#naBasis").value, custom:true
      });
      addingModel = false; saveAll(); renderAll();
    });
    tr.querySelector("#naCancel").addEventListener("click", ()=>{ addingModel = false; runCalc(); });
    tr.querySelector("#naName").focus();
  }

  [...MODELS].sort((a,b)=>a.usd-b.usd).forEach(m=>{
    const r = rateInr(m);
    const t = BASIS[m.basis] || BASIS.est;
    const tr = el("tr", m===main ? {class:"sel"} : {});
    tr.innerHTML =
      '<td class="model">'+esc(m.name)+(m.dead?' <span class="tag dead">Sep ’26</span>':'')+
        (m.custom?' <span class="tag est">added</span>':'')+'</td>'+
      '<td class="tier">'+esc(m.tier)+'</td>'+
      '<td><span class="tag '+t[0]+'">'+t[1]+'</span></td>'+
      '<td class="num">$'+m.usd.toFixed(3)+'</td>'+
      '<td class="num">₹'+nf2.format(r)+'</td>'+
      '<td class="num">'+inr(r*secs*qty*attempts)+'</td>';
    tr.addEventListener("click", ()=>{ $("cModel").value = m.id; runCalc(); });
    tb.appendChild(tr);
  });

  const custom = MODELS.filter(m=>m.custom).length;
  $("mNote").innerHTML =
    "Researched prices <b>v"+RATECARD_VERSION+"</b>, read-only" + (custom ? " · "+custom+" added by you" : "") +
    " — from official API pages (Google, OpenAI, Runway, Luma, Vidu, Kling rate card) and hosted rates "+
    "(fal.ai, OpenRouter). Basis: <b>API</b> = official API price · <b>Sub</b> = subscription-equivalent · "+
    "<b>3rd-party</b> = hosted/estimated. Sora shuts down 24 Sep 2026. ₹ follows the live exchange rate.";
}
$("mAdd").addEventListener("click", ()=>{ addingModel = true; runCalc(); });
/* ── boot ─────────────────────────────────────────────────── */
function renderAll(){
  renderRibbon(); renderCalc(); renderDocs();
}
renderAll();
if(ratecardUpdated){                           // new researched prices arrived
  fxNote = "rate card updated to v" + RATECARD_VERSION;
  renderRibbon();
  setTimeout(()=>{ fxNote = ""; renderRibbon(); }, 6000);
}
refreshFx();                                   // fetch once per day on load
setInterval(()=>refreshFx(), 60*60*1000);      // re-check hourly if the tab stays open
})();
