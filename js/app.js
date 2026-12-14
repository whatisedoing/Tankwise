import { APP_NAME, APP_VERSION } from "./config.js";
import { sb, db } from "./db.js";
import { SCENE_NARROW, SCENE_WIDE } from "./scene.js";
import * as U from "./units.js";
import * as M from "./maint.js";
import * as W from "./testing.js";
import * as L from "./life.js";
import * as T from "./tasks.js";
import * as DT from "./dt.js";
import * as CAL from "./calendar.js";
import * as P from "./push.js";
import * as MD from "./media.js";
import * as F from "./filter.js";
import * as TL from "./timeline.js";
import * as IMP from "./importer.js";
import * as LIVE from "./livescene.js";

/* ------------------------------------------------------------------ state */
const state = {
  user: null,
  tanks: [],
  equipment: [],
  tasks: [], logs: [], badges: [], strips: [], params: [], tests: [], testValues: [], livestock: [], media: [], photos: [], events: [], dayNotes: [], attachments: [], mediaChanges: [],
  settings: { units: { ...U.DEFAULT_UNITS }, active_tank_id: null, remind_time: "09:00", ha_webhook_url: "" },
  urls: {},
};
const units = () => state.settings.units;
const density = () => { try { return localStorage.getItem("tw-density") || "compact"; } catch (e) { return "compact"; } };
const applyDensity = () => document.body.classList.toggle("comfy", density() === "comfy");
applyDensity();
const $app = document.getElementById("app");

/* ---------------------------------------------------------------- helpers */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const todayISO = () => new Date().toLocaleDateString("en-CA");
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const prettyToday = () => { const d = new Date(); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const prettyDate = (s) => { if (!s) return "-"; const d = new Date(s + "T00:00:00"); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

let toastTimer;
function toast(msg, isErr = false) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "show" + (isErr ? " err" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ""), 3200);
}

const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  tank: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/></svg>',
  fish: '<svg viewBox="0 0 24 24"><path d="M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z"/><circle cx="8" cy="11" r=".6"/></svg>',
  plant: '<svg viewBox="0 0 24 24"><path d="M12 21V11"/><path d="M12 13c-5 0-7-3-7-7 4 0 7 2 7 7z"/><path d="M12 11c0-4 3-6 7-6 0 4-3 7-7 6z"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 7v10M7 12h10"/></svg>',
  check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-7"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  flask: '<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
  log: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
};

/* ------------------------------------------------------------ art helpers */
const sceneNarrow = SCENE_NARROW.replace('class="scene"', 'class="scene narrow"');
const sceneWide = SCENE_WIDE.replace('class="scene"', 'class="scene wide"');

function ringsSvg(size = 108, values = null) {
  const rings = [[48, "#A86BE0"], [39, "#C2D65A"], [30, "#D4825C"], [21, "#E394CF"]];
  const body = rings.map(([r, c], i) => {
    const circ = 2 * Math.PI * r;
    const v = values ? values[i] : 0;
    return `<circle r="${r}" fill="none" stroke="#4a306a" stroke-width="7"/>` +
      (v ? `<circle r="${r}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(circ * v) / 100} ${circ}" transform="rotate(-90)"/>` : "");
  }).join("");
  return `<svg width="${size}" height="${size}" viewBox="-54 -54 108 108" aria-hidden="true">${body}<text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#C9B7DA">${values ? "" : "--"}</text></svg>`;
}

/* ------------------------------------------------------------------- data */
const liveTanks = () => state.tanks.filter((t) => !t.archived);
const activeTank = () => liveTanks().find((t) => t.id === state.settings.active_tank_id) || liveTanks()[0] || null;
const equipFor = (tankId) => state.equipment.filter((e) => e.tank_id === tankId);

async function loadAll() {
  const [tanks, equipment, settings] = await Promise.all([db.tanks(), db.equipment(), db.settings()]);
  await Promise.all([M.load(), W.load(), L.load(), P.refresh(), TL.load(), MD.load(), F.load()]);
  state.tanks = tanks;
  state.equipment = equipment;
  if (settings) state.settings = { units: { ...U.DEFAULT_UNITS, ...settings.units }, active_tank_id: settings.active_tank_id, cat_colors: settings.cat_colors || null, remind_time: settings.remind_time || "09:00", ha_webhook_url: settings.ha_webhook_url || "" };
  T.setColors(state.settings.cat_colors);
  if (!liveTanks().find((t) => t.id === state.settings.active_tank_id)) state.settings.active_tank_id = liveTanks()[0]?.id || null;
}

async function persistSettings() {
  try {
    await db.saveSettings({ user_id: state.user.id, units: state.settings.units, active_tank_id: state.settings.active_tank_id, cat_colors: state.settings.cat_colors || null, remind_time: state.settings.remind_time || "09:00", ha_webhook_url: state.settings.ha_webhook_url || null });
  } catch (e) { toast("Could not save settings: " + e.message, true); }
}

async function setActive(id) {
  state.settings.active_tank_id = id;
  await persistSettings();
}

async function hydratePhotos() {
  const imgs = [...document.querySelectorAll("img[data-path]")];
  const need = [...new Set(imgs.map((i) => i.dataset.path).filter((p) => p && !state.urls[p]))];
  if (need.length) {
    try { Object.assign(state.urls, await db.signedUrls(need)); } catch (e) { /* photos are optional */ }
  }
  imgs.forEach((i) => { const u = state.urls[i.dataset.path]; if (u) i.src = u; });
}

/* ------------------------------------------------------------------ shell */
function navHtml(active) {
  const items = [["home", "Home", ICON.home], ["tanks", "Tanks", ICON.tank], ["life", "Life", ICON.fish], ["tasks", "Tasks", ICON.check], ["log", "Log", ICON.log], ["stats", "Stats", ICON.stats]];
  return `<nav class="nav"><div class="brand">${esc(APP_NAME)}</div>${items.map(([k, l, i]) => `<a href="#/${k}" class="${active === k ? "on" : ""}">${i}<span>${l}</span></a>`).join("")}<a href="#/settings" class="${active === "settings" ? "on" : ""} desk-only">${ICON.gear}<span>Settings</span></a></nav>`;
}
const shell = (content, active) => `<div class="shell"><main class="main"><div class="page">${content}</div></main>${navHtml(active)}</div>`;

function hero({ withControls = true } = {}) {
  const t = activeTank();
  const pill = withControls && t ? `<button class="pill" data-act="switch-tank" style="border:1px solid rgba(241,236,246,.28)">${esc(t.name)} <span style="opacity:.7">${t.volume_l ? "- " + U.fmtVol(t.volume_l, units()) : ""}</span> <span style="opacity:.7">&#9662;</span></button>` : "";
  const gear = withControls ? `<a class="gear" href="#/settings" aria-label="Settings">${ICON.gear}</a>` : "";
  return `<div class="hero">${sceneNarrow}${sceneWide}${withControls ? LIVE.layer(state, t) : ""}<div class="t"><h1>${esc(APP_NAME)}</h1><div class="date">${prettyToday()}</div></div>${pill}${gear}</div>`;
}

/* ------------------------------------------------------------------ pages */
function pageHome() {
  const t = activeTank();
  const noTank = !liveTanks().length;
  const tanksList = liveTanks().map((x) => `<a class="item" href="#/tanks/${x.id}"><span class="dot"></span><div>${esc(x.name)}<div class="sub">${esc(x.water_type)}${x.volume_l ? " - " + U.fmtVol(x.volume_l, units()) : ""} - ${U.ageText(x.setup_date)}</div></div><span class="end">${equipFor(x.id).length} equipment</span></a>`).join("");
  return `${hero()}
  ${M.homeHealth()}
  <div class="bigbtns">
    <button class="bigbtn b-olive" data-act="log-item">Log an Item<small>Tank, equipment, fish, plant</small>${ICON.plus}</button>
    <button class="bigbtn b-mauve" data-act="maintenance">Maintenance<small>Tasks and water tests</small>${ICON.check}</button>
  </div>
  <div class="pad"><div class="section-title">Coming up</div>${M.homeComing()}
  <div class="section-title">Your tanks</div>${noTank ? `<div class="card empty">No tanks yet.</div>` : `<div class="list">${tanksList}</div>`}
  <div class="version">${esc(APP_NAME)} v${esc(APP_VERSION)}</div></div>`;
}

function tankCard(t) {
  const eq = equipFor(t.id).length;
  const img = t.photo_path ? `<img data-path="${esc(t.photo_path)}" alt="" />` : "";
  return `<a class="tankcard" href="#/tanks/${t.id}"><div class="ph">${img}</div><div class="body"><h3>${esc(t.name)}</h3>
    <div class="meta"><span class="tag">${esc(t.water_type)}</span>${t.volume_l ? `<span class="tag">${U.fmtVol(t.volume_l, units())}</span>` : ""}<span class="tag">${U.ageText(t.setup_date)}</span><span class="tag">${eq} equipment</span></div></div></a>`;
}

function pageTanks() {
  const live = liveTanks(), past = state.tanks.filter((t) => t.archived);
  return `<div class="pagehead"><div><h1>Tanks</h1><div class="sub">${live.length} active${past.length ? `, ${past.length} past` : ""}</div></div><button class="btn primary" data-act="new-tank">Add tank</button></div>
  <div class="section-title" style="margin-top:6px"></div>
  ${live.length ? `<div class="tankgrid">${live.map(tankCard).join("")}</div>` : `<div class="pad"><div class="card empty">No active tanks. Tap Add tank to start.</div></div>`}
  ${past.length ? `<div class="pad"><div class="section-title">Past tanks</div><div class="list">${past.map((t) => `<a class="item" href="#/tanks/${t.id}"><span class="dot" style="background:var(--muted)"></span><div>${esc(t.name)}<div class="sub">${esc(t.tank_type || t.water_type)}${t.setup_date ? " - " + prettyDate(t.setup_date) : ""}${t.ended_on ? " to " + prettyDate(t.ended_on) : ""}</div></div><span class="end">&rsaquo;</span></a>`).join("")}</div></div>` : ""}`;
}

function pageTank(id) {
  const t = state.tanks.find((x) => x.id === id);
  if (!t) return `<a class="back" href="#/tanks">&larr; Tanks</a><div class="pad"><div class="card empty" style="margin-top:12px">That tank was not found.</div></div>`;
  const u = units();
  const eq = equipFor(t.id);
  const photo = t.photo_path ? `<img data-path="${esc(t.photo_path)}" alt="" />` : "";
  const stat = (k, v) => `<div class="stat"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`;
  return `<a class="back" href="#/tanks">&larr; Tanks</a>
  <div class="pagehead"><div><h1>${esc(t.name)}</h1><div class="sub">${esc(t.water_type)} - ${t.archived ? "Past tank" : U.ageText(t.setup_date)}</div></div><button class="btn secondary" data-act="edit-tank" data-id="${t.id}">Edit</button></div>
  <div class="pad"><div class="card" style="padding:0;overflow:hidden;margin-top:10px"><div class="detail-photo">${photo}</div>
  <div style="padding:16px"><div class="stats">${stat("Volume", U.fmtVol(t.volume_l, u))}${stat("Size (L x W x H)", U.fmtDims(t, u))}${stat("Set up", prettyDate(t.setup_date))}${stat("Target temp", U.fmtTemp(t.target_temp_c, u))}${stat("Substrate", t.substrate || "-")}${stat("Water type", t.water_type)}${stat("Tank", [t.tank_type, t.tank_brand].filter(Boolean).join(" - ") || "-")}${stat("Stand", [t.stand_type, t.stand_brand].filter(Boolean).join(" - ") || "-")}${t.archived ? stat("Ended", prettyDate(t.ended_on)) : ""}</div>
  ${t.stand_notes ? `<p style="margin-top:10px;color:var(--muted);white-space:pre-wrap">Stand: ${esc(t.stand_notes)}</p>` : ""}
  ${t.notes ? `<p style="margin-top:14px;color:var(--muted);white-space:pre-wrap">${esc(t.notes)}</p>` : ""}</div></div>
  <div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Equipment</span><button class="btn secondary" style="padding:8px 14px;min-height:38px;font-size:14px" data-act="new-equip" data-id="${t.id}">Add</button></div>
  ${eq.length ? `<div class="list">${eq.map((e) => `<a class="item" href="#/equip/${e.id}"><span class="eqicon ${e.kind === "filter" ? "flt" : ""}">${F.miniOf(e)}</span><div>${esc(e.name)}<div class="sub">${esc(kindLabel(e.kind))}${e.brand ? " - " + esc(e.brand) : ""}${e.model ? " " + esc(e.model) : ""}</div></div><span class="end">&rsaquo;</span></a>`).join("")}</div>` : `<div class="card empty">No equipment logged for this tank yet.</div>`}
  ${TL.tankTimeline(t)}${L.tankSection(t)}${M.tankSection(t)}${W.tankSection(t)}
  <div class="section-title">Danger zone</div><button class="btn danger" data-act="delete-tank" data-id="${t.id}">Delete this tank</button>
  <div class="version">${esc(APP_NAME)} v${esc(APP_VERSION)}</div></div>`;
}

function pageSoon(title, text) {
  return `<div class="pagehead"><div><h1>${title}</h1></div></div><div class="pad"><div class="card empty" style="margin-top:12px">${text}</div></div>`;
}

function pageSettings() {
  const u = units();
  const seg = (key) => `<div class="seg">${U.UNIT_OPTIONS[key].map(([v, l]) => `<button data-act="unit" data-key="${key}" data-val="${v}" class="${u[key] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  return `<div class="pagehead"><div><h1>Settings</h1><div class="sub">${esc(state.user.email || "")}</div></div></div>
  <div class="pad"><div class="card" style="margin-top:12px"><div class="setrow"><label>Volume</label>${seg("volume")}</div><div class="setrow"><label>Length</label>${seg("length")}</div><div class="setrow" style="margin-bottom:0"><label>Temperature</label>${seg("temp")}</div></div>
  <p class="hint" style="margin-top:10px">Each unit switches on its own. Everything is stored in metric, so you can switch any time without losing accuracy.</p>
  <div class="section-title">Task group colours</div><div class="card">${T.CAT_KEYS.map((k) => `<div class="colrow"><span class="dot" style="background:${T.CATS[k].color}"></span><label>${T.CATS[k].label}</label><div class="sws">${T.PALETTE.map((c) => `<button data-act="cat-color" data-cat="${k}" data-col="${c}" class="${T.CATS[k].color === c ? "on" : ""}" style="background:${c}" aria-label="${c}"></button>`).join("")}</div></div>`).join("")}</div>
  <p class="hint" style="margin-top:10px">Picking a colour another group already uses swaps the two. The rings, dots and charts follow.</p>
  <div class="section-title">Reminders</div>${P.card(state, DT, esc)}
  <div class="section-title">Display</div><div class="card"><div class="setrow" style="margin-bottom:0"><label>Density</label><div class="seg"><button class="${density() === "compact" ? "on" : ""}" data-act="density" data-val="compact">Compact</button><button class="${density() === "comfy" ? "on" : ""}" data-act="density" data-val="comfy">Comfortable</button></div></div></div>
  <div class="section-title">Data</div><div class="card"><div class="sub" style="margin-bottom:10px">Bring in log entries from another app. Old tanks are kept as past tanks.</div><div class="row-btns"><button class="btn secondary" data-act="import-csv">Import from CSV</button><button class="btn ghost" data-act="export-csv">Export my log</button></div></div>
  <div class="section-title">Account</div><button class="btn ghost" data-act="signout">Sign out</button>
  <div class="version">${esc(APP_NAME)} v${esc(APP_VERSION)}</div></div>`;
}

/* ------------------------------------------------------------------ login */
function renderLogin(mode = "in") {
  $app.innerHTML = `<div class="login">${hero({ withControls: false })}
  <div class="box"><div class="card"><h2 style="font-size:24px;margin-bottom:14px">${mode === "in" ? "Sign in" : "Create account"}</h2>
  <div class="field"><label for="em">Email</label><input class="input" id="em" type="email" autocomplete="email" inputmode="email"></div>
  <div class="field"><label for="pw">Password</label><input class="input" id="pw" type="password" autocomplete="${mode === "in" ? "current-password" : "new-password"}"></div>
  <div class="row-btns"><button class="btn primary" id="go" style="flex:1">${mode === "in" ? "Sign in" : "Create account"}</button></div>
  <p style="margin-top:14px;text-align:center"><button class="btn ghost" id="swap" style="min-height:40px;padding:8px 16px;font-size:14px">${mode === "in" ? "Need an account? Create one" : "Have an account? Sign in"}</button></p></div>
  <div class="version">${esc(APP_NAME)} v${esc(APP_VERSION)}</div></div></div>`;
  const go = async () => {
    const email = document.getElementById("em").value.trim();
    const password = document.getElementById("pw").value;
    if (!email || !password) return toast("Enter your email and password", true);
    const b = document.getElementById("go"); b.disabled = true;
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) { toast("Check your email to confirm, then sign in"); b.disabled = false; return; }
      }
    } catch (e) { toast(e.message || "Sign-in failed", true); b.disabled = false; }
  };
  document.getElementById("go").onclick = go;
  document.getElementById("pw").onkeydown = (e) => { if (e.key === "Enter") go(); };
  document.getElementById("swap").onclick = () => renderLogin(mode === "in" ? "up" : "in");
}

/* ----------------------------------------------------------------- router */
function route() {
  const h = (location.hash || "#/home").replace(/^#\/?/, "");
  const [a, b, c] = h.split("/");
  return { page: a || "home", id: b, sub: c };
}

function render() {
  if (!state.user) return;
  const { page, id, sub } = route();
  let html = "", active = page;
  if (page === "home") html = pageHome();
  else if (page === "tanks" && id) { html = pageTank(id); active = "tanks"; }
  else if (page === "tanks") html = pageTanks();
  else if (page === "life") html = L.pageLife(id);
  else if (page === "stock") { html = L.pageStock(id); active = "life"; }
  else if (page === "equip") { html = L.pageEquip(id); active = "tanks"; }
  else if (page === "tasks" && id) html = M.pageTask(id);
  else if (page === "tasks") html = M.pageTasks();
  else if (page === "log" && id === "calendar") html = CAL.pageCalendar(), active = "log";
  else if (page === "log") html = TL.pageLog();
  else if (page === "timeline") html = TL.pageTimeline(id), active = "tanks";
  else if (page === "stats") html = M.pageStats(["health", "water", "badges"].includes(id) ? id : "health", sub);
  else if (page === "settings") html = pageSettings();
  else html = pageHome(), active = "home";
  $app.innerHTML = shell(html, active);
  hydratePhotos();
  M.afterRender();
  P.maybeSync(state);
}

window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });

/* ----------------------------------------------------------------- clicks */
document.addEventListener("click", async (ev) => {
  const a = ev.target.closest("[data-act]");
  if (!a || !state.user) return;
  const act = a.dataset.act;
  if (await MD.onAct(act, a)) return;
  if (await TL.onAct(act, a)) return;
  if (await F.onAct(act, a)) return;
  if (await IMP.onAct(act, a)) return;
  if (await CAL.onAct(act, a)) return;
  if (await M.onAct(act, a)) return;
  if (await W.onAct(act, a)) return;
  if (await L.onAct(act, a)) return;
  if (act === "log-item") openLogMenu();
  else if (act === "switch-tank") openTankSwitcher();
  else if (act === "new-tank") flowTank();
  else if (act === "edit-tank") openEditTank(a.dataset.id);
  else if (act === "new-equip") flowEquipment(a.dataset.id);
  else if (act === "edit-equip") openEditEquipment(a.dataset.id);
  else if (act === "delete-tank") deleteTank(a.dataset.id);
  else if (act === "push-on" || act === "push-off" || act === "push-test") {
    P.status.busy = true; P.status.msg = ""; render();
    try {
      if (act === "push-on") { await P.enable(); P.status.msg = "Turned on. Send a test to check it."; P.forceSync(state); }
      else if (act === "push-off") { await P.disable(); P.status.msg = "Turned off on this device."; P.forceSync(state); }
      else { const r = await P.sendTest(); P.status.msg = r && r.pushed ? "Test sent. It should appear in a few seconds." : "Nothing was delivered. Try turning it off and on again."; }
    } catch (e) { P.status.msg = e.message || "That did not work."; }
    P.status.busy = false; render();
  }
  else if (act === "rem-save") {
    state.settings.remind_time = DT.readTimeField(document, "rem-time") || "09:00";
    state.settings.ha_webhook_url = (document.getElementById("ha-url")?.value || "").trim();
    await persistSettings(); P.forceSync(state); P.status.msg = "Saved."; render(); toast("Reminder settings saved");
  }
  else if (act === "density") { try { localStorage.setItem("tw-density", a.dataset.val); } catch (e) { /* ignore */ } applyDensity(); render(); }
  else if (act === "export-csv") exportCsv();
  else if (act === "signout") { await sb.auth.signOut(); }
  else if (act === "cat-color") {
    const cur = {}; T.CAT_KEYS.forEach((k) => (cur[k] = T.CATS[k].color));
    const other = T.CAT_KEYS.find((k) => cur[k] === a.dataset.col && k !== a.dataset.cat);
    if (other) cur[other] = cur[a.dataset.cat];
    cur[a.dataset.cat] = a.dataset.col;
    state.settings.cat_colors = cur; T.setColors(cur);
    await persistSettings();
    render();
  }
  else if (act === "unit") {
    state.settings.units[a.dataset.key] = a.dataset.val;
    await persistSettings();
    render();
  }
});

/* ------------------------------------------------------------------ export */
function exportCsv() {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const tn = (id) => state.tanks.find((t) => t.id === id)?.name || "";
  const rows = [["date", "time", "tank", "kind", "title", "amount_pct", "notes"]];
  for (const l of state.logs) rows.push([new Date(l.done_at).toLocaleDateString("en-CA"), DT.fmtTime(l.done_at), tn(l.tank_id), "maintenance", l.task_name, l.amount_pct ?? "", l.notes || ""]);
  for (const e of state.events) rows.push([new Date(e.happened_at).toLocaleDateString("en-CA"), DT.fmtTime(e.happened_at), tn(e.tank_id), "event:" + e.kind, e.title, "", e.detail || ""]);
  rows.sort((a, b) => (a[0] === "date" ? -1 : b[0] === "date" ? 1 : a[0].localeCompare(b[0])));
  const blob = new Blob([rows.map((r) => r.map(q).join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `tankwise-log-${todayISO()}.csv`; document.body.appendChild(a); a.click(); a.remove();
  toast("Log exported");
}

/* ---------------------------------------------------------- sheets/wizard */
function sheet(inner) {
  const root = el("div", "sheet", inner);
  document.body.appendChild(root);
  document.body.style.overflow = "hidden";
  const close = () => { root.remove(); if (!document.querySelector(".sheet")) document.body.style.overflow = ""; };
  return { root, close };
}

function runFlow({ steps, data, save, done }) {
  const s0 = sheet("");
  const root = s0.root;
  let i = 0;
  const close = s0.close;
  function draw() {
    const s = steps[i];
    const last = i === steps.length - 1;
    root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${ICON.x}</button><div class="dots">${steps.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div></div>
      <div class="body">${s.html(data)}</div>
      <div class="foot">${i > 0 ? '<button class="btn ghost" data-back>Back</button>' : ""}<button class="btn primary" data-next>${last ? s.nextLabel || "Save" : s.nextLabel || "Next"}</button></div>`;
    root.querySelector("[data-x]").onclick = close;
    const back = root.querySelector("[data-back]");
    if (back) back.onclick = () => { s.collect && s.collect(root, data); do i--; while (i > 0 && steps[i].skip && steps[i].skip(data)); draw(); };
    root.querySelector("[data-next]").onclick = () => next();
    root.querySelectorAll("input.input").forEach((inp) => inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && inp.type !== "file") next(); }));
    s.bind && s.bind(root, data, { next, redraw: draw, close });
    const first = root.querySelector("input.input:not([type=date]):not([type=file])");
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
  }
  async function next() {
    const s = steps[i];
    s.collect && s.collect(root, data);
    const msg = s.validate && s.validate(data);
    if (msg) return toast(msg, true);
    if (i < steps.length - 1) { do i++; while (i < steps.length - 1 && steps[i].skip && steps[i].skip(data)); draw(); return; }
    const btn = root.querySelector("[data-next]");
    btn.disabled = true; btn.textContent = "Saving...";
    try {
      const res = await save(data);
      done(root, res, close);
    } catch (e) {
      console.error(e);
      toast(e.message || "Could not save", true);
      btn.disabled = false; btn.textContent = "Save";
    }
  }
  draw();
  return { close };
}

const val = (root, id) => (root.querySelector("#" + id) || {}).value ?? "";
const choiceHtml = (opts, current) => `<div class="choices">${opts.map(([v, l, sub, dis]) => `<button class="choice ${current === v ? "sel" : ""}" data-v="${v}" ${dis ? "disabled" : ""}>${l}${sub ? `<small>${sub}</small>` : ""}</button>`).join("")}</div>`;
function bindChoices(root, onPick) {
  root.querySelectorAll(".choice:not([disabled])").forEach((b) => b.addEventListener("click", () => {
    root.querySelectorAll(".choice").forEach((x) => x.classList.remove("sel"));
    b.classList.add("sel");
    onPick(b.dataset.v);
  }));
}
const doneScreen = (root, title, text, buttons) => {
  root.innerHTML = `<div class="top"><span style="flex:1"></span></div><div class="body"><h2>${title}</h2><p class="lead">${text}</p><div class="row-btns" style="flex-direction:column">${buttons.map((b, k) => `<button class="btn ${b.cls || "primary"}" data-b="${k}">${b.label}</button>`).join("")}</div></div>`;
  root.querySelectorAll("[data-b]").forEach((el2) => (el2.onclick = () => buttons[+el2.dataset.b].fn()));
};

/* ------------------------------------------------------------ Log an Item */
function openLogMenu() {
  const s = sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${ICON.x}</button><span style="flex:1"></span></div>
  <div class="body"><h2>What are you logging?</h2><p class="lead">Pick one and I will walk you through it.</p>
  ${choiceHtml([["tank", "A tank", "Size, age, water type"], ["equip", "Equipment", "Filter, heater, light..."], ["fish", "Fish", "Species, quantity, health"], ["plant", "A plant", "Species and quantity"], ["test", "Water test", "Read a test strip"], ["event", "Event", "Lighting, loss, treatment..."], ["media", "Filter media change", "Baskets and photos"]])}</div>`;
  s.root.querySelector("[data-x]").onclick = s.close;
  bindChoices(s.root, (v) => {
    s.close();
    if (v === "tank") flowTank();
    if (v === "fish") L.flowStock("fish");
    if (v === "plant") L.flowStock("plant");
    if (v === "test") W.openTest();
    if (v === "event") TL.flowEvent(activeTank()?.id);
    if (v === "media") F.openService(null, { tankId: activeTank()?.id });
    if (v === "equip") {
      if (!state.tanks.length) { toast("Add a tank first, then equipment", true); flowTank(); } else flowEquipment();
    }
  });
}

function openTankSwitcher() {
  const s = sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${ICON.x}</button><span style="flex:1"></span></div>
  <div class="body"><h2>Which tank?</h2><p class="lead">This is the tank you are working on.</p>
  <div class="choices one">${liveTanks().map((t) => `<button class="choice ${t.id === activeTank()?.id ? "sel" : ""}" data-v="${t.id}">${esc(t.name)}<small>${esc(t.water_type)}${t.volume_l ? " - " + U.fmtVol(t.volume_l, units()) : ""}</small></button>`).join("")}</div></div>`;
  s.root.querySelector("[data-x]").onclick = s.close;
  bindChoices(s.root, async (id) => { await setActive(id); s.close(); render(); });
}

/* --------------------------------------------------------------- tank flow */
const TANK_TYPES = ["Standard glass", "Rimless glass", "Low-iron rimless", "Acrylic", "Bowfront", "All-in-one", "Cube", "Nano", "Stock tank", "Other"];
const STAND_TYPES = ["Cabinet stand", "Open metal frame", "Wood frame", "Furniture (dresser, shelf)", "DIY build", "Counter or desk", "No stand"];
const tankStandFields = (d) => `<div class="field"><label>Tank type</label><input class="input" id="f-ttype" list="tt-l" placeholder="Rimless glass" value="${esc(d.tank_type || "")}"><datalist id="tt-l">${TANK_TYPES.map((x) => `<option value="${x}">`).join("")}</datalist></div>
  <div class="field"><label>Tank brand or model</label><input class="input" id="f-tbrand" placeholder="Fluval Flex, Aqueon, custom..." value="${esc(d.tank_brand || "")}"></div>
  <div class="field"><label>Stand type</label><input class="input" id="f-stype" list="st-l" placeholder="Cabinet stand" value="${esc(d.stand_type || "")}"><datalist id="st-l">${STAND_TYPES.map((x) => `<option value="${x}">`).join("")}</datalist></div>
  <div class="field"><label>Stand brand or model</label><input class="input" id="f-sbrand" value="${esc(d.stand_brand || "")}"></div>
  <div class="field"><label>Stand notes</label><textarea class="textarea" id="f-snotes" placeholder="Dimensions, weight rating, levelling...">${esc(d.stand_notes || "")}</textarea></div>`;
const readTankStand = (r, d) => { d.tank_type = val(r, "f-ttype"); d.tank_brand = val(r, "f-tbrand"); d.stand_type = val(r, "f-stype"); d.stand_brand = val(r, "f-sbrand"); d.stand_notes = val(r, "f-snotes"); };
const SUBSTRATES = ["Gravel", "Sand", "Aquasoil", "Mixed", "None"];
const WATER_TYPES = [["freshwater", "Freshwater", "Most community tanks"], ["saltwater", "Saltwater", "Marine and reef"], ["brackish", "Brackish", "Between fresh and salt"]];

function sizeFields(d) {
  const u = units();
  return `<div class="grid3"><div class="field"><label>Length (${U.lenLabel(u)})</label><input class="input" id="f-L" type="number" inputmode="decimal" step="any" value="${esc(d.L ?? "")}"></div>
  <div class="field"><label>Width (${U.lenLabel(u)})</label><input class="input" id="f-W" type="number" inputmode="decimal" step="any" value="${esc(d.W ?? "")}"></div>
  <div class="field"><label>Height (${U.lenLabel(u)})</label><input class="input" id="f-H" type="number" inputmode="decimal" step="any" value="${esc(d.H ?? "")}"></div></div>
  <div class="field"><label>Volume (${U.volLabel(u)})</label><input class="input" id="f-vol" type="number" inputmode="decimal" step="any" value="${esc(d.vol ?? "")}"></div>
  <p class="hint">Volume fills in from the dimensions. Change it if your real volume is different, for example after rock and substrate.</p>`;
}
function bindSize(root, d) {
  const u = units();
  const recalc = () => {
    if (d.volTouched) return;
    const L = U.lenFromInput(val(root, "f-L"), u), W = U.lenFromInput(val(root, "f-W"), u), H = U.lenFromInput(val(root, "f-H"), u);
    const g = U.grossLitres(L, W, H);
    if (g) root.querySelector("#f-vol").value = U.volToDisplay(g, u);
  };
  ["f-L", "f-W", "f-H"].forEach((id) => root.querySelector("#" + id).addEventListener("input", recalc));
  root.querySelector("#f-vol").addEventListener("input", () => (d.volTouched = true));
}
const collectSize = (root, d) => { d.L = val(root, "f-L"); d.W = val(root, "f-W"); d.H = val(root, "f-H"); d.vol = val(root, "f-vol"); };

function tankRow(d) {
  const u = units();
  const L = U.lenFromInput(d.L, u), W = U.lenFromInput(d.W, u), H = U.lenFromInput(d.H, u);
  return {
    name: d.name.trim(),
    water_type: d.water_type || "freshwater",
    length_cm: L, width_cm: W, height_cm: H,
    volume_l: U.volFromInput(d.vol, u) ?? U.grossLitres(L, W, H),
    setup_date: d.setup_date || null,
    substrate: d.substrate?.trim() || null,
    target_temp_c: U.tempFromInput(d.temp, u),
    notes: d.notes?.trim() || null,
    tank_type: d.tank_type?.trim() || null, tank_brand: d.tank_brand?.trim() || null, stand_type: d.stand_type?.trim() || null, stand_brand: d.stand_brand?.trim() || null, stand_notes: d.stand_notes?.trim() || null,
  };
}

function flowTank() {
  const u = units();
  const data = { name: "", water_type: "freshwater", setup_date: todayISO(), substrate: "", temp: "", notes: "", tank_type: "", tank_brand: "", stand_type: "", stand_brand: "", stand_notes: "" };
  const steps = [
    { html: (d) => `<h2>Name your tank</h2><p class="lead">Something you will recognise, like the room or size.</p><div class="field"><input class="input" id="f-name" placeholder="Living room 29 gal" value="${esc(d.name)}"></div>`,
      collect: (r, d) => (d.name = val(r, "f-name")), validate: (d) => (d.name.trim() ? null : "Give the tank a name") },
    { html: (d) => `<h2>What kind of water?</h2><p class="lead">You can change this later.</p>${choiceHtml(WATER_TYPES, d.water_type)}`,
      bind: (r, d, c) => bindChoices(r, (v) => { d.water_type = v; setTimeout(c.next, 160); }) },
    { html: (d) => `<h2>How big is it?</h2><p class="lead">Outside glass dimensions are fine. Skip any you do not know.</p>${sizeFields(d)}`,
      bind: (r, d) => bindSize(r, d), collect: collectSize,
      validate: (d) => (U.volFromInput(d.vol, u) || U.grossLitres(U.lenFromInput(d.L, u), U.lenFromInput(d.W, u), U.lenFromInput(d.H, u)) ? null : "Enter the dimensions or the volume") },
    { html: (d) => `<h2>Tank and stand</h2><p class="lead">What it is built from. All optional.</p>${tankStandFields(d)}`, collect: (r, d) => readTankStand(r, d) },
    { html: (d) => `<h2>When was it set up?</h2><p class="lead">This gives the tank its age.</p><div class="field"><input class="input" id="f-date" type="date" max="${todayISO()}" value="${esc(d.setup_date)}"></div>
      <div class="chips"><button class="chipbtn" data-q="today">Today</button><button class="chipbtn" data-q="none">Not sure</button></div>`,
      bind: (r) => r.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { r.querySelector("#f-date").value = b.dataset.q === "today" ? todayISO() : ""; })),
      collect: (r, d) => (d.setup_date = val(r, "f-date")) },
    { html: (d) => `<h2>Substrate and temperature</h2><p class="lead">Both are optional.</p><div class="chips">${SUBSTRATES.map((s) => `<button class="chipbtn ${d.substrate === s ? "sel" : ""}" data-s="${s}">${s}</button>`).join("")}</div>
      <div class="field"><label>Substrate (or type your own)</label><input class="input" id="f-sub" value="${esc(d.substrate)}"></div>
      <div class="field"><label>Target temperature (${U.tempLabel(u)})</label><input class="input" id="f-temp" type="number" inputmode="decimal" step="any" placeholder="${u.temp === "f" ? "78" : "25.5"}" value="${esc(d.temp)}"></div>`,
      bind: (r) => r.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => { r.querySelector("#f-sub").value = b.dataset.s; r.querySelectorAll("[data-s]").forEach((x) => x.classList.toggle("sel", x === b)); })),
      collect: (r, d) => { d.substrate = val(r, "f-sub"); d.temp = val(r, "f-temp"); } },
    { html: (d) => `<h2>Photo and notes</h2><p class="lead">Optional. A photo shows on the tank card.</p>
      <div class="photobox" id="pb">${d.photoFile ? `<img src="${URL.createObjectURL(d.photoFile)}" alt="">` : "<span>Tap to add a photo</span>"}</div>
      <input type="file" id="f-photo" accept="image/*" class="hidden">
      <div class="field" style="margin-top:14px"><label>Notes</label><textarea class="textarea" id="f-notes">${esc(d.notes)}</textarea></div>`,
      bind: (r, d, c) => { const inp = r.querySelector("#f-photo"); r.querySelector("#pb").onclick = () => inp.click(); inp.onchange = () => { if (inp.files[0]) { d.notes = val(r, "f-notes"); d.photoFile = inp.files[0]; c.redraw(); } }; },
      collect: (r, d) => (d.notes = val(r, "f-notes")) },
    { nextLabel: "Save tank", html: (d) => {
        const row = tankRow(d);
        return `<h2>Looks good?</h2><p class="lead">Check the details, then save.</p><div class="review">
        <div class="r"><span>Name</span><span>${esc(row.name)}</span></div><div class="r"><span>Water</span><span>${esc(row.water_type)}</span></div>
        <div class="r"><span>Volume</span><span>${U.fmtVol(row.volume_l, u)}</span></div><div class="r"><span>Size</span><span>${U.fmtDims(row, u)}</span></div>
        <div class="r"><span>Tank</span><span>${esc([row.tank_type, row.tank_brand].filter(Boolean).join(" - ") || "-")}</span></div><div class="r"><span>Stand</span><span>${esc([row.stand_type, row.stand_brand].filter(Boolean).join(" - ") || "-")}</span></div>
        <div class="r"><span>Set up</span><span>${prettyDate(row.setup_date)}</span></div><div class="r"><span>Substrate</span><span>${esc(row.substrate || "-")}</span></div>
        <div class="r"><span>Target temp</span><span>${U.fmtTemp(row.target_temp_c, u)}</span></div><div class="r"><span>Photo</span><span>${d.photoFile ? "Added" : "None"}</span></div></div>`; } },
  ];
  runFlow({
    steps, data,
    save: async (d) => {
      let tank = await db.addTank(tankRow(d));
      if (d.photoFile) {
        try { const path = await db.uploadPhoto(d.photoFile, state.user.id, tank.id); tank = await db.updateTank(tank.id, { photo_path: path }); }
        catch (e) { toast("Tank saved, but the photo did not upload: " + e.message, true); }
      }
      state.tanks.push(tank);
      if (!state.settings.active_tank_id || state.tanks.length === 1) await setActive(tank.id);
      render();
      return tank;
    },
    done: (root, tank, close) => doneScreen(root, "Tank saved", `${esc(tank.name)} is in your list. Want to add its equipment now?`, [
      { label: "Add equipment", fn: () => { close(); flowEquipment(tank.id); } },
      { label: "Done", cls: "ghost", fn: () => { close(); location.hash = "#/tanks/" + tank.id; } },
    ]),
  });
}

/* --------------------------------------------------------- equipment flow */
const KINDS = [["filter", "Filter"], ["heater", "Heater"], ["light", "Light"], ["pump", "Pump / powerhead"], ["co2", "CO2 system"], ["air", "Air pump"], ["thermometer", "Thermometer"], ["other", "Other"]];
const kindLabel = (k) => (KINDS.find((x) => x[0] === k) || [0, k || "Other"])[1];
const EXAMPLE = { filter: "AquaClear 50", heater: "Inkbird 200W", light: "Planted tank LED", pump: "Flow pump", co2: "CO2 regulator", air: "Air pump", thermometer: "Digital thermometer", other: "Name" };

function flowEquipment(tankId) {
  const data = { tank_id: tankId || activeTank()?.id || state.tanks[0]?.id, kind: "", name: "", brand: "", model: "", installed_on: todayISO(), notes: "", trays: 4, has_coarse: false, filterTouched: false };
  const steps = [];
  if (!tankId && state.tanks.length > 1) {
    steps.push({ html: (d) => `<h2>Which tank?</h2><p class="lead">Where does this equipment live?</p><div class="choices one">${state.tanks.map((t) => `<button class="choice ${d.tank_id === t.id ? "sel" : ""}" data-v="${t.id}">${esc(t.name)}<small>${esc(t.water_type)}${t.volume_l ? " - " + U.fmtVol(t.volume_l, units()) : ""}</small></button>`).join("")}</div>`,
      bind: (r, d, c) => bindChoices(r, (v) => { d.tank_id = v; setTimeout(c.next, 160); }) });
  }
  steps.push(
    { html: (d) => `<h2>What kind of equipment?</h2><p class="lead">Pick the closest match.</p>${choiceHtml(KINDS.map(([v, l]) => [v, l]), d.kind)}`,
      bind: (r, d, c) => bindChoices(r, (v) => { d.kind = v; setTimeout(c.next, 160); }), validate: (d) => (d.kind ? null : "Pick a kind") },
    { html: (d) => `<h2>Which one is it?</h2><p class="lead">Brand and model help later when you need to look up parts.</p>
      <div class="field"><label>Name</label><input class="input" id="f-name" placeholder="${esc(EXAMPLE[d.kind] || "Name")}" value="${esc(d.name)}"></div>
      <div class="grid2"><div class="field"><label>Brand</label><input class="input" id="f-brand" value="${esc(d.brand)}"></div><div class="field"><label>Model</label><input class="input" id="f-model" value="${esc(d.model)}"></div></div>`,
      collect: (r, d) => { d.name = val(r, "f-name"); d.brand = val(r, "f-brand"); d.model = val(r, "f-model"); if (d.kind === "filter" && !d.filterTouched && /fluval/i.test(d.brand + " " + d.name) && /\b(20[4-7]|30[4-7]|40[4-7])\b/.test(d.model + " " + d.name)) { d.has_coarse = true; d.trays = 4; } }, validate: (d) => (d.name.trim() ? null : "Give it a name") },
    { skip: (d) => d.kind !== "filter", html: (d) => `<h2>How is the filter laid out?</h2><p class="lead">Canister filters stack media in baskets, and some have a coarse sponge column beside them. This draws the diagram you will track.</p>
      <div class="field"><label>Media baskets</label><input class="input" id="f-trays" type="number" inputmode="numeric" min="1" max="12" value="${esc(d.trays)}"></div>
      <div class="field"><label class="check"><input type="checkbox" id="f-coarse" ${d.has_coarse ? "checked" : ""}> Has a coarse sponge column (like the Fluval 206)</label></div>`,
      collect: (r, d) => { d.trays = Math.max(1, Math.min(12, parseInt(val(r, "f-trays"), 10) || 4)); d.has_coarse = r.querySelector("#f-coarse").checked; d.filterTouched = true; } },
    { html: (d) => `<h2>When did you install it?</h2><p class="lead">Handy for knowing when to replace parts.</p><div class="field"><input class="input" id="f-date" type="date" max="${todayISO()}" value="${esc(d.installed_on)}"></div>
      <div class="chips"><button class="chipbtn" data-q="today">Today</button><button class="chipbtn" data-q="none">Not sure</button></div>
      <div class="field"><label>Notes</label><textarea class="textarea" id="f-notes">${esc(d.notes)}</textarea></div>`,
      bind: (r) => r.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { r.querySelector("#f-date").value = b.dataset.q === "today" ? todayISO() : ""; })),
      collect: (r, d) => { d.installed_on = val(r, "f-date"); d.notes = val(r, "f-notes"); } },
    { nextLabel: "Save equipment", html: (d) => `<h2>Looks good?</h2><p class="lead">Check the details, then save.</p><div class="review">
      <div class="r"><span>Tank</span><span>${esc(state.tanks.find((t) => t.id === d.tank_id)?.name || "-")}</span></div><div class="r"><span>Kind</span><span>${esc(kindLabel(d.kind))}</span></div>
      <div class="r"><span>Name</span><span>${esc(d.name)}</span></div><div class="r"><span>Brand / model</span><span>${esc([d.brand, d.model].filter(Boolean).join(" ") || "-")}</span></div>
      <div class="r"><span>Installed</span><span>${prettyDate(d.installed_on)}</span></div></div>` },
  );
  runFlow({
    steps, data,
    save: async (d) => {
      const e = await db.addEquipment({ tank_id: d.tank_id, kind: d.kind, name: d.name.trim(), brand: d.brand.trim() || null, model: d.model.trim() || null, installed_on: d.installed_on || null, notes: d.notes.trim() || null, ...(d.kind === "filter" ? { trays: d.trays, has_coarse: d.has_coarse } : {}) });
      state.equipment.push(e);
      render();
      return e;
    },
    done: (root, e, close) => doneScreen(root, "Equipment saved", `${esc(e.name)} was added.`, [
      { label: "Add another", fn: () => { close(); flowEquipment(e.tank_id); } },
      { label: "Done", cls: "ghost", fn: close },
    ]),
  });
}

/* ------------------------------------------------------------- edit sheets */
function openEditTank(id) {
  const t = state.tanks.find((x) => x.id === id);
  if (!t) return;
  const u = units();
  const d = { L: U.lenToDisplay(t.length_cm, u) ?? "", W: U.lenToDisplay(t.width_cm, u) ?? "", H: U.lenToDisplay(t.height_cm, u) ?? "", vol: U.volToDisplay(t.volume_l, u) ?? "", volTouched: true };
  const s = sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${ICON.x}</button><h2 style="font-size:22px">Edit tank</h2></div><div class="body">
  <div class="field"><label>Name</label><input class="input" id="f-name" value="${esc(t.name)}"></div>
  <div class="field"><label>Water type</label><select class="select" id="f-wt">${WATER_TYPES.map(([v, l]) => `<option value="${v}" ${t.water_type === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
  ${sizeFields(d)}
  ${tankStandFields(t)}
  <div class="field"><label>Set up on</label><input class="input" id="f-date" type="date" max="${todayISO()}" value="${esc(t.setup_date || "")}"></div>
  <div class="field"><label>Substrate</label><input class="input" id="f-sub" value="${esc(t.substrate || "")}"></div>
  <div class="field"><label>Target temperature (${U.tempLabel(u)})</label><input class="input" id="f-temp" type="number" inputmode="decimal" step="any" value="${esc(U.tempToDisplay(t.target_temp_c, u) ?? "")}"></div>
  <div class="field"><label>Photo</label><div class="photobox" id="pb">${t.photo_path ? `<img data-path="${esc(t.photo_path)}" alt="">` : "<span>Tap to add a photo</span>"}</div><input type="file" id="f-photo" accept="image/*" class="hidden"></div>
  <div class="field"><label>Notes</label><textarea class="textarea" id="f-notes">${esc(t.notes || "")}</textarea></div>
  <div class="field"><label class="check"><input type="checkbox" id="f-arch" ${t.archived ? "checked" : ""}> This is a past tank (archive it)</label></div>
  <div class="field"><label>Ended on</label><input class="input" id="f-ended" type="date" max="${todayISO()}" value="${esc(t.ended_on || "")}"></div></div>
  <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="save">Save changes</button></div>`;
  hydratePhotos();
  bindSize(s.root, d);
  let newFile = null;
  const inp = s.root.querySelector("#f-photo");
  s.root.querySelector("#pb").onclick = () => inp.click();
  inp.onchange = () => { if (inp.files[0]) { newFile = inp.files[0]; s.root.querySelector("#pb").innerHTML = `<img src="${URL.createObjectURL(newFile)}" alt="">`; } };
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#save").onclick = async (ev) => {
    const r = s.root;
    const dd = { name: val(r, "f-name"), water_type: val(r, "f-wt"), L: val(r, "f-L"), W: val(r, "f-W"), H: val(r, "f-H"), vol: val(r, "f-vol"), setup_date: val(r, "f-date"), substrate: val(r, "f-sub"), temp: val(r, "f-temp"), notes: val(r, "f-notes") };
    if (!dd.name.trim()) return toast("Give the tank a name", true);
    ev.target.disabled = true;
    try {
      const row = tankRow(dd);
      readTankStand(r, dd); Object.assign(row, tankRow({ ...dd }));
      row.archived = r.querySelector("#f-arch").checked; row.ended_on = val(r, "f-ended") || (row.archived ? todayISO() : null);
      if (row.archived && !t.archived) { await db.deactivateTank(t.id); state.tasks = state.tasks.map((x) => (x.tank_id === t.id ? { ...x, is_active: false } : x)); }
      if (newFile) { row.photo_path = await db.uploadPhoto(newFile, state.user.id, t.id); }
      const up = await db.updateTank(t.id, row);
      if (newFile && t.photo_path) db.removePhoto(t.photo_path);
      state.tanks = state.tanks.map((x) => (x.id === t.id ? up : x));
      s.close(); render(); toast("Saved");
    } catch (e) { toast(e.message || "Could not save", true); ev.target.disabled = false; }
  };
}

function openEditEquipment(id) {
  const e = state.equipment.find((x) => x.id === id);
  if (!e) return;
  const s = sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${ICON.x}</button><h2 style="font-size:22px">Edit equipment</h2></div><div class="body">
  <div class="field"><label>Kind</label><select class="select" id="f-kind">${KINDS.map(([v, l]) => `<option value="${v}" ${e.kind === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
  <div class="field"><label>Name</label><input class="input" id="f-name" value="${esc(e.name)}"></div>
  <div class="grid2"><div class="field"><label>Brand</label><input class="input" id="f-brand" value="${esc(e.brand || "")}"></div><div class="field"><label>Model</label><input class="input" id="f-model" value="${esc(e.model || "")}"></div></div>
  <div class="field"><label>Installed on</label><input class="input" id="f-date" type="date" max="${todayISO()}" value="${esc(e.installed_on || "")}"></div>
  <div class="field"><label>Notes</label><textarea class="textarea" id="f-notes">${esc(e.notes || "")}</textarea></div>
  <button class="btn danger" id="del" style="margin-top:6px">Remove this equipment</button></div>
  <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="save">Save changes</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#save").onclick = async (ev) => {
    const r = s.root;
    if (!val(r, "f-name").trim()) return toast("Give it a name", true);
    ev.target.disabled = true;
    try {
      const up = await db.updateEquipment(e.id, { kind: val(r, "f-kind"), name: val(r, "f-name").trim(), brand: val(r, "f-brand").trim() || null, model: val(r, "f-model").trim() || null, installed_on: val(r, "f-date") || null, notes: val(r, "f-notes").trim() || null });
      state.equipment = state.equipment.map((x) => (x.id === e.id ? up : x));
      s.close(); render(); toast("Saved");
    } catch (er) { toast(er.message || "Could not save", true); ev.target.disabled = false; }
  };
  s.root.querySelector("#del").onclick = async () => {
    if (!confirm("Remove this equipment?")) return;
    try { await db.deleteEquipment(e.id); state.equipment = state.equipment.filter((x) => x.id !== e.id); s.close(); location.hash = "#/tanks/" + e.tank_id; render(); toast("Removed"); }
    catch (er) { toast(er.message || "Could not remove", true); }
  };
}

async function deleteTank(id) {
  const t = state.tanks.find((x) => x.id === id);
  if (!t) return;
  if (!confirm(`Delete "${t.name}" and everything logged for it? This cannot be undone.`)) return;
  try {
    await db.deleteTank(id);
    if (t.photo_path) db.removePhoto(t.photo_path);
    state.tanks = state.tanks.filter((x) => x.id !== id);
    state.equipment = state.equipment.filter((x) => x.tank_id !== id);
    state.tasks = state.tasks.filter((x) => x.tank_id !== id);
    state.logs = state.logs.filter((x) => x.tank_id !== id);
    state.livestock = state.livestock.filter((x) => x.tank_id !== id);
    state.media = state.media.filter((m) => state.equipment.find((q) => q.id === m.equipment_id));
    const gone = new Set(state.tests.filter((x) => x.tank_id === id).map((x) => x.id));
    state.tests = state.tests.filter((x) => x.tank_id !== id);
    state.testValues = state.testValues.filter((x) => !gone.has(x.test_id));
    if (state.settings.active_tank_id === id) await setActive(state.tanks[0]?.id || null);
    location.hash = "#/tanks";
    toast("Tank deleted");
  } catch (e) { toast(e.message || "Could not delete", true); }
}

const ctx = { prettyDate, kindLabel, state, activeTank, esc, toast, render, runFlow, choiceHtml, bindChoices, doneScreen, val, todayISO, ICON, sheet, hydratePhotos, openTest: () => W.openTest(), waterTab: (t) => W.waterTab(t) };
MD.init(ctx);
F.init(ctx);
TL.init(ctx, (k, t) => L.flowStock(k, t));
IMP.init(ctx);
M.init(ctx);
CAL.init(ctx, M);
P.init(ctx);
W.init(ctx);
L.init(ctx);

/* ------------------------------------------------------------------- boot */
async function onSession(session) {
  if (session?.user) {
    state.user = session.user;
    $app.innerHTML = `<div class="login"><div class="hero">${sceneNarrow}${sceneWide}<div class="t"><h1>${esc(APP_NAME)}</h1><div class="date">Loading...</div></div></div></div>`;
    try { await loadAll(); } catch (e) { toast("Could not load your data: " + e.message, true); }
    render();
  } else {
    state.user = null;
    state.tanks = []; state.equipment = []; state.tasks = []; state.logs = []; state.badges = []; state.strips = []; state.params = []; state.tests = []; state.testValues = []; state.livestock = []; state.media = []; state.photos = []; state.events = []; state.dayNotes = []; state.attachments = []; state.mediaChanges = [];
    renderLogin();
  }
}

sb.auth.onAuthStateChange((event, session) => {
  if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "SIGNED_OUT") {
    // avoid reloading everything on silent token refreshes
    if (event === "SIGNED_IN" && state.user && session?.user?.id === state.user.id) return;
    setTimeout(() => onSession(session), 0);
  }
});
