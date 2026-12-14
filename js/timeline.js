// The tank timeline: one card per day with pills for what was done, expandable details, day notes, photos and events.
import { db } from "./db.js";
import * as T from "./tasks.js";
import * as DT from "./dt.js";
import * as CAL from "./calendar.js";
import * as MD from "./media.js";
import * as F from "./filter.js";

let C = null, addStockFlow = null;
export function init(ctx, addStock) { C = ctx; addStockFlow = addStock; }
const st = () => C.state;
const esc = (s) => C.esc(s);
const { dayOf } = MD;
const WDN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export async function load() {
  const [events, dayNotes] = await Promise.all([db.events(), db.dayNotes()]);
  st().events = events; st().dayNotes = dayNotes;
}

export const EVENT_KINDS = [
  ["lighting", "Lighting change", "Hours, intensity or a new fixture"],
  ["death", "Loss", "A fish, shrimp or plant died"],
  ["addition", "Addition", "New fish, plants or livestock"],
  ["removal", "Removed or rehomed", "Taken out of the tank alive"],
  ["treatment", "Treatment or dosing", "Medication, fertiliser, additives"],
  ["equipment", "Equipment change", "Installed, replaced or repaired"],
  ["scape", "Aquascape or plant work", "Trim, replant, rearrange"],
  ["algae", "Algae or problem", "Something to keep an eye on"],
  ["feeding", "Feeding change", "Food or schedule"],
  ["note", "Other note", "Anything else"],
];
const evLabel = (k) => (EVENT_KINDS.find((x) => x[0] === k) || [0, "Event"])[1];
const EVCOL = { lighting: "#E3C46A", death: "#D4825C", addition: "#C2D65A", removal: "#E394CF", treatment: "#6FB6B0", equipment: "#9378BC", scape: "#86A845", algae: "#B0584A", feeding: "#E3A57A", note: "#C9B7DA" };

/* ------------------------------------------------------------------ data */
export function daysFor(tankId) {
  const map = new Map();
  const get = (d) => { let x = map.get(d); if (!x) { x = { day: d, logs: [], events: [], note: null, photos: [] }; map.set(d, x); } return x; };
  for (const l of st().logs) if (l.tank_id === tankId) get(dayOf(l.done_at)).logs.push(l);
  for (const e of st().events) if (e.tank_id === tankId) get(dayOf(e.happened_at)).events.push(e);
  for (const n of st().dayNotes) if (n.tank_id === tankId && (n.notes || "").trim()) get(n.day).note = n;
  for (const a of st().attachments) if (a.tank_id === tankId) { const d = get(a.day); if (!a.log_id && !a.event_id && !a.equipment_id) d.photos.push(a); }
  const days = [...map.values()].sort((a, b) => b.day.localeCompare(a.day));
  for (const d of days) { d.logs.sort((a, b) => new Date(a.done_at) - new Date(b.done_at)); d.events.sort((a, b) => new Date(a.happened_at) - new Date(b.happened_at)); }
  return days;
}
function dayLabel(d) {
  const x = new Date(d + "T00:00:00"), t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const diff = Math.round((t0 - x) / T.DAY);
  return { main: `${WDN[x.getDay()]} ${x.getDate()} ${MON[x.getMonth()]}${x.getFullYear() !== t0.getFullYear() ? " " + x.getFullYear() : ""}`, rel: diff === 0 ? "Today" : diff === 1 ? "Yesterday" : diff > 1 && diff < 60 ? `${diff} days ago` : "" };
}

/* ------------------------------------------------------------- day cards */
const open = new Set();            // "tankId|day" of cards the person has opened
export const openDay = (tankId, day) => open.add(tankId + "|" + day);
const shown = {};                  // tankId -> number of days showing
const filt = { mode: "all" };

const pill = (c, text) => `<span class="pl" style="--c:${c}">${esc(text)}</span>`;
function logPill(l) { return pill(T.CATS[l.category]?.color || "#C9B7DA", l.task_name + (l.amount_pct ? ` ${l.amount_pct}%` : "")); }

function dayCard(tankId, d) {
  const key = tankId + "|" + d.day, isOpen = open.has(key), lb = dayLabel(d.day);
  const allPhotos = MD.attachOf((a) => a.tank_id === tankId && a.day === d.day);
  const pills = d.logs.map(logPill).join("") + d.events.map((e) => pill(EVCOL[e.kind] || "#C9B7DA", e.title)).join("");
  const cover = (d.photos[0] || allPhotos[0]);
  return `<div class="day ${isOpen ? "open" : ""}" data-key="${esc(key)}">
    <button class="dayhead" data-act="day-toggle" data-tank="${tankId}" data-day="${d.day}" aria-expanded="${isOpen}">
      <div class="dl"><b>${lb.main}</b>${lb.rel ? `<span class="sub">${lb.rel}</span>` : ""}${d.note ? `<span class="sub">Has a note</span>` : ""}</div>
      <div class="pills">${pills || `<span class="sub">Notes and photos</span>`}</div>
      ${cover ? `<span class="dthumb"><img data-path="${esc(cover.path)}" alt="" loading="lazy">${allPhotos.length > 1 ? `<span class="pcov">${allPhotos.length}</span>` : ""}</span>` : ""}
      <span class="chev">&rsaquo;</span></button>
    ${isOpen ? `<div class="daybody">${dayBody(tankId, d)}</div>` : ""}</div>`;
}

function logDetail(tankId, d, l) {
  const photos = MD.attachOf((a) => a.log_id === l.id);
  const extra = [l.amount_pct ? l.amount_pct + "% changed" : "", l.notes || ""].filter(Boolean).join(" - ");
  const isFilter = l.category === "filter" || /filter|media|cartridge/i.test(l.task_name || "");
  const hasFilter = st().equipment.some((e) => e.tank_id === tankId && e.kind === "filter");
  const baskets = photos.filter((p) => p.level != null), plain = photos.filter((p) => p.level == null);
  const changes = st().mediaChanges.filter((m) => m.log_id === l.id);
  return `<div class="li"><div class="lh"><span class="dot" style="background:${T.CATS[l.category]?.color || "#C9B7DA"}"></span><div style="flex:1;min-width:0"><b>${esc(l.task_name)}</b><div class="sub">${DT.fmtTime(l.done_at)}${extra ? " - " + esc(extra) : ""}</div></div>
    <button class="iconbtn sm" data-act="edit-log" data-id="${l.id}" aria-label="Edit">${C.ICON.edit}</button></div>
    ${changes.length ? `<div class="chg">${changes.map((m) => `<div class="sub">${m.level === 0 ? "Coarse sponge" : "Basket " + m.level}: ${esc(m.action)}${m.media_name ? " - " + esc(m.media_name) : ""}${m.note ? " (" + esc(m.note) + ")" : ""}</div>`).join("")}</div>` : ""}
    ${MD.thumbsHtml(plain, `<button class="addph" data-act="att-add" data-tank="${tankId}" data-day="${d.day}" data-log="${l.id}">+ Photo</button>`)}
    ${baskets.length ? `<div class="sub" style="margin-top:6px">Media baskets</div>${MD.thumbsHtml(baskets)}` : ""}
    ${isFilter && hasFilter ? `<button class="btn ghost sm" style="margin-top:8px" data-act="svc-log" data-tank="${tankId}" data-day="${d.day}" data-log="${l.id}">Record basket changes</button>` : ""}</div>`;
}

function eventDetail(tankId, d, e) {
  const photos = MD.attachOf((a) => a.event_id === e.id);
  return `<div class="li"><div class="lh"><span class="dot" style="background:${EVCOL[e.kind] || "#C9B7DA"}"></span><div style="flex:1;min-width:0"><b>${esc(e.title)}</b><div class="sub">${esc(evLabel(e.kind))} - ${DT.fmtTime(e.happened_at)}${e.qty ? " - " + e.qty : ""}${e.detail ? " - " + esc(e.detail) : ""}</div></div>
    <button class="iconbtn sm" data-act="ev-edit" data-id="${e.id}" aria-label="Edit">${C.ICON.edit}</button></div>
    ${MD.thumbsHtml(photos, `<button class="addph" data-act="att-add" data-tank="${tankId}" data-day="${d.day}" data-event="${e.id}">+ Photo</button>`)}</div>`;
}

function dayBody(tankId, d) {
  const dayPhotos = d.photos;
  return `${d.logs.length ? `<div class="dsec">Maintenance</div>${d.logs.map((l) => logDetail(tankId, d, l)).join("")}` : ""}
  ${d.events.length ? `<div class="dsec">Events</div>${d.events.map((e) => eventDetail(tankId, d, e)).join("")}` : ""}
  <div class="dsec">Notes for the day</div>
  <textarea class="textarea daynote" data-daynote data-tank="${tankId}" data-day="${d.day}" placeholder="How did the tank look? Anything you noticed or changed?">${esc(d.note?.notes || "")}</textarea>
  <div class="dsec">Tank photos</div>
  ${MD.thumbsHtml(dayPhotos, `<button class="addph" data-act="att-add" data-tank="${tankId}" data-day="${d.day}">+ Photos</button>`)}
  <div class="row-btns" style="margin-top:12px"><button class="btn ghost sm" data-act="ev-new" data-tank="${tankId}" data-day="${d.day}">Add an event</button></div>`;
}

export function dayCards(tankId, { limit = 20, mode = filt.mode } = {}) {
  let days = daysFor(tankId);
  if (mode === "maint") days = days.filter((d) => d.logs.length);
  else if (mode === "events") days = days.filter((d) => d.events.length);
  else if (mode === "photos") days = days.filter((d) => MD.attachOf((a) => a.tank_id === tankId && a.day === d.day).length);
  const n = shown[tankId] || limit;
  const html = days.slice(0, n).map((d) => dayCard(tankId, d)).join("");
  const more = days.length > n ? `<button class="btn secondary" style="width:100%;margin-top:10px" data-act="tl-more" data-tank="${tankId}">Show more (${days.length - n} more days)</button>` : "";
  return (html || `<div class="card empty">Nothing here yet.</div>`) + more;
}

const modeChips = () => `<div class="chips" style="margin:0 0 10px">${[["all", "All"], ["maint", "Maintenance"], ["events", "Events"], ["photos", "With photos"]].map(([k, l]) => `<button class="chipbtn ${filt.mode === k ? "sel" : ""}" data-act="tl-mode" data-mode="${k}">${l}</button>`).join("")}</div>`;

export function pageLog() {
  const t = C.activeTank();
  const head = `<div class="pagehead"><div><h1>Log</h1><div class="sub">${t ? esc(t.name) : "No tank yet"}</div></div>${t ? `<button class="btn primary" data-act="ev-new" data-tank="${t.id}">Event</button>` : ""}</div><div class="pad">${CAL.tabsHtml("list")}`;
  if (!t) return head + `<div class="card empty">Add a tank to start a log.</div></div>`;
  return head + summary(t.id) + modeChips() + dayCards(t.id) + `</div>`;
}
export function pageTimeline(tankId) {
  const t = st().tanks.find((x) => x.id === tankId);
  if (!t) return `<a class="back" href="#/tanks">&larr; Tanks</a><div class="pad"><div class="card empty">That tank was not found.</div></div>`;
  return `<a class="back" href="#/tanks/${t.id}">&larr; ${esc(t.name)}</a><div class="pagehead"><div><h1>Timeline</h1><div class="sub">${esc(t.name)}</div></div><button class="btn primary" data-act="ev-new" data-tank="${t.id}">Event</button></div><div class="pad">${summary(t.id)}${modeChips()}${dayCards(t.id)}</div>`;
}
function summary(tankId) {
  const days = daysFor(tankId), photos = st().attachments.filter((a) => a.tank_id === tankId).length;
  if (!days.length) return "";
  const first = days[days.length - 1].day, logs = st().logs.filter((l) => l.tank_id === tankId).length;
  return `<div class="tlsum"><span><b>${days.length}</b> days</span><span><b>${logs}</b> tasks</span><span><b>${st().events.filter((e) => e.tank_id === tankId).length}</b> events</span><span><b>${photos}</b> photos</span><span class="sub">since ${C.prettyDate(first)}</span></div>`;
}

// Section on a tank's page: photos over time plus the latest days.
export function tankTimeline(t) {
  const photos = st().attachments.filter((a) => a.tank_id === t.id && !a.equipment_id).sort((a, b) => b.day.localeCompare(a.day) || new Date(b.created_at) - new Date(a.created_at)).slice(0, 24);
  const strip = photos.length ? `<div class="tlstrip">${photos.map((a) => `<button class="tlp" data-act="att-open" data-id="${a.id}"><img data-path="${esc(a.path)}" alt="" loading="lazy"><span>${esc(C.prettyDate(a.day).replace(/ \d{4}$/, ""))}</span></button>`).join("")}</div>` : "";
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Timeline</span><span style="display:flex;gap:8px"><button class="btn secondary sm" data-act="ev-new" data-tank="${t.id}">Event</button><a class="btn secondary sm" href="#/timeline/${t.id}">See all</a></span></div>
  ${summary(t.id)}${strip}${dayCards(t.id, { limit: 5, mode: "all" }).replace(/<button class="btn secondary"[^>]*data-act="tl-more"[^>]*>[^<]*<\/button>/, "")}`;
}

/* ---------------------------------------------------------------- events */
const livestockOf = (tankId) => st().livestock.filter((x) => x.tank_id === tankId && x.is_active);

export async function recordAddition(row) {
  try {
    const when = row.added_on ? new Date(row.added_on + "T12:00:00").toISOString() : new Date().toISOString();
    const e = await db.addEvent({ tank_id: row.tank_id, kind: "addition", happened_at: when, title: `Added ${row.quantity > 1 ? row.quantity + " " : ""}${row.name}`, qty: row.quantity, livestock_id: row.id });
    st().events.push(e);
  } catch (err) { console.error(err); }
}

export function flowEvent(tankId, { day, kind, ev } = {}) {
  if (!st().tanks.length) { C.toast("Add a tank first", true); return; }
  tankId = tankId || C.activeTank()?.id;
  const nowLocal = day ? `${day}T12:00` : DT.localInputValue();
  const data = ev ? { tank_id: ev.tank_id, kind: ev.kind, title: ev.title, detail: ev.detail || "", when: DT.localInputValue(new Date(ev.happened_at)), qty: ev.qty ?? "", livestock_id: ev.livestock_id || "", hours: ev.data?.hours ?? "", intensity: ev.data?.intensity ?? "", fixture: ev.data?.fixture || "", files: [] }
    : { tank_id: tankId, kind: kind || "", title: "", detail: "", when: nowLocal, qty: 1, livestock_id: "", hours: "", intensity: "", fixture: "", files: [] };
  const needStock = (k) => k === "death" || k === "removal";
  const steps = [];
  if (!ev) steps.push({ html: (d) => `<h2>What happened?</h2><p class="lead">It is added to the timeline for that day.</p>${C.choiceHtml(EVENT_KINDS.map(([v, l, s]) => [v, l, s]), d.kind)}`,
    bind: (r, d, c) => C.bindChoices(r, (v) => { d.kind = v; if (v === "addition") { c.close(); addStockFlow("fish", d.tank_id); return; } setTimeout(c.next, 160); }), validate: (d) => (d.kind ? null : "Pick one") });
  steps.push({ nextLabel: "Save event", html: (d) => {
      const stock = livestockOf(d.tank_id);
      const fix = st().equipment.filter((e) => e.tank_id === d.tank_id && e.kind === "light");
      let body = "";
      if (needStock(d.kind)) body += `<div class="field"><label>Which one?</label><select class="select" id="ev-ls"><option value="">Choose</option>${stock.map((x) => `<option value="${x.id}" ${d.livestock_id === x.id ? "selected" : ""}>${esc(x.name)} (${x.quantity})</option>`).join("")}</select></div>
        <div class="field"><label>How many</label><input class="input" id="ev-qty" type="number" inputmode="numeric" min="1" value="${esc(d.qty)}"></div>`;
      if (d.kind === "lighting") body += `<div class="field"><label>Fixture</label><select class="select" id="ev-fix"><option value="">Not specified</option>${fix.map((e) => `<option ${d.fixture === e.name ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select></div>
        <div class="grid2"><div class="field"><label>Hours per day</label><input class="input" id="ev-hrs" type="number" inputmode="decimal" step="any" value="${esc(d.hours)}"></div><div class="field"><label>Intensity (%)</label><input class="input" id="ev-int" type="number" inputmode="decimal" min="0" max="100" value="${esc(d.intensity)}"></div></div>`;
      const ph = d.kind === "death" ? "Cause, if you know" : d.kind === "lighting" ? "Spectrum, schedule, why" : "Details";
      return `<h2>${esc(evLabel(d.kind))}</h2>
        <div class="field"><label>Title</label><input class="input" id="ev-title" placeholder="${esc(defaultTitle(d))}" value="${esc(d.title)}"></div>
        ${body}<div class="field"><label>Details</label><textarea class="textarea" id="ev-detail" placeholder="${ph}">${esc(d.detail)}</textarea></div>
        <div class="field"><label>When</label>${DT.dateTimeField("ev-when", d.when, C.todayISO())}</div>
        <div class="field"><label>Photos</label><button class="btn ghost" data-pickph>${d.files.length ? d.files.length + " selected - change" : "Add photos"}</button></div>`;
    },
    bind: (r, d, c) => { r.querySelector("[data-pickph]").onclick = async () => { collect(r, d); const f = await MD.pickFiles(); if (f.length) d.files = f; c.redraw(); }; },
    collect: (r, d) => collect(r, d),
    validate: (d) => (needStock(d.kind) && !d.livestock_id ? "Choose which one" : null) });

  function collect(r, d) {
    const g = (id) => (r.querySelector("#" + id) || {}).value;
    if (g("ev-title") != null) d.title = g("ev-title"); if (g("ev-detail") != null) d.detail = g("ev-detail");
    if (g("ev-ls") != null) d.livestock_id = g("ev-ls"); if (g("ev-qty") != null) d.qty = g("ev-qty");
    if (g("ev-fix") != null) d.fixture = g("ev-fix"); if (g("ev-hrs") != null) d.hours = g("ev-hrs"); if (g("ev-int") != null) d.intensity = g("ev-int");
    d.when = DT.readDateTime(r, "ev-when") || d.when;
  }
  function defaultTitle(d) {
    if (d.kind === "lighting") return `Lighting: ${d.hours ? d.hours + " h" : "changed"}${d.intensity ? " at " + d.intensity + "%" : ""}`;
    const x = st().livestock.find((y) => y.id === d.livestock_id);
    if (d.kind === "death") return `Lost ${d.qty > 1 ? d.qty + " " : ""}${x?.name || "livestock"}`;
    if (d.kind === "removal") return `Removed ${d.qty > 1 ? d.qty + " " : ""}${x?.name || "livestock"}`;
    return evLabel(d.kind);
  }
  C.runFlow({ steps, data,
    save: async (d) => {
      const when = new Date(d.when); const iso = isNaN(when) ? new Date().toISOString() : when.toISOString();
      const qty = needStock(d.kind) ? Math.max(1, parseInt(d.qty, 10) || 1) : null;
      const row = { tank_id: d.tank_id, kind: d.kind, happened_at: iso, title: d.title.trim() || defaultTitle(d), detail: d.detail.trim() || null, qty, livestock_id: d.livestock_id || null,
        data: d.kind === "lighting" ? { hours: numOrNull(d.hours), intensity: numOrNull(d.intensity), fixture: d.fixture || null } : {} };
      let saved;
      if (ev) { saved = await db.updateEvent(ev.id, row); st().events = st().events.map((x) => (x.id === ev.id ? saved : x)); }
      else { saved = await db.addEvent(row); st().events.push(saved); }
      if (!ev && needStock(d.kind) && d.livestock_id) {
        const x = st().livestock.find((y) => y.id === d.livestock_id);
        if (x) { const left = Math.max(0, (x.quantity || 0) - qty); const up = await db.updateLivestock(x.id, { quantity: left, is_active: left > 0 }); st().livestock = st().livestock.map((y) => (y.id === x.id ? up : y)); }
      }
      if (d.files.length) await MD.addAttachments({ tank_id: d.tank_id, day: dayOf(iso), event_id: saved.id }, d.files);
      open.add(d.tank_id + "|" + dayOf(iso));
      C.render();
      return saved;
    },
    done: (root, e, close) => C.doneScreen(root, ev ? "Event updated" : "Event added", esc(e.title), [{ label: "Done", fn: close }, ...(ev ? [] : [{ label: "Add another", cls: "ghost", fn: () => { close(); flowEvent(d0(e)); } }])]),
  });
  const d0 = (e) => e.tank_id;
}
const numOrNull = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);

async function deleteEvent(id) {
  const e = st().events.find((x) => x.id === id);
  if (!e || !confirm(`Delete "${e.title}"?`)) return;
  try {
    const paths = st().attachments.filter((a) => a.event_id === id).map((a) => a.path);
    await db.deleteEvent(id); paths.forEach((p) => db.removePhoto(p));
    st().attachments = st().attachments.filter((a) => a.event_id !== id); st().events = st().events.filter((x) => x.id !== id);
    C.render(); C.toast("Event deleted");
  } catch (err) { C.toast(err.message || "Could not delete", true); }
}

/* ----------------------------------------------------------------- acts */
export async function onAct(act, a) {
  const d = a.dataset;
  if (act === "day-toggle") { const k = d.tank + "|" + d.day; open.has(k) ? open.delete(k) : open.add(k); C.render(); return true; }
  if (act === "tl-more") { shown[d.tank] = (shown[d.tank] || 20) + 20; C.render(); return true; }
  if (act === "tl-mode") { filt.mode = d.mode; shown[C.activeTank()?.id] = 0; Object.keys(shown).forEach((k) => delete shown[k]); C.render(); return true; }
  if (act === "ev-new") { flowEvent(d.tank, { day: d.day }); return true; }
  if (act === "ev-edit") { const e = st().events.find((x) => x.id === d.id); if (e) editEvent(e); return true; }
  if (act === "att-add") {
    const files = await MD.pickFiles();
    if (!files.length) return true;
    C.toast(`Uploading ${files.length} photo${files.length === 1 ? "" : "s"}...`);
    const rows = await MD.addAttachments({ tank_id: d.tank, day: d.day, log_id: d.log || null, event_id: d.event || null }, files);
    open.add(d.tank + "|" + d.day); C.render(); if (rows.length) C.toast(`${rows.length} photo${rows.length === 1 ? "" : "s"} added`);
    return true;
  }
  if (act === "svc-log") { F.openService(null, { tankId: d.tank, logId: d.log, day: d.day }); return true; }
  return false;
}

function editEvent(e) {
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">${esc(evLabel(e.kind))}</h2></div><div class="body">
    <div class="field"><label>Title</label><input class="input" id="e-title" value="${esc(e.title)}"></div>
    <div class="field"><label>Details</label><textarea class="textarea" id="e-detail">${esc(e.detail || "")}</textarea></div>
    <div class="field"><label>When</label>${DT.dateTimeField("e-when", DT.localInputValue(new Date(e.happened_at)), C.todayISO())}</div>
    <button class="btn danger" id="e-del" style="margin-top:6px">Delete this event</button></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="e-save">Save</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close; s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#e-save").onclick = async (ev) => {
    const r = s.root, when = new Date(DT.readDateTime(r, "e-when") || e.happened_at);
    if (!C.val(r, "e-title").trim()) return C.toast("Give it a title", true);
    ev.target.disabled = true;
    try {
      const up = await db.updateEvent(e.id, { title: C.val(r, "e-title").trim(), detail: C.val(r, "e-detail").trim() || null, happened_at: (isNaN(when) ? new Date(e.happened_at) : when).toISOString() });
      st().events = st().events.map((x) => (x.id === e.id ? up : x)); s.close(); C.render(); C.toast("Saved");
    } catch (er) { C.toast(er.message || "Could not save", true); ev.target.disabled = false; }
  };
  s.root.querySelector("#e-del").onclick = () => { s.close(); deleteEvent(e.id); };
}

// Day notes save themselves when the box loses focus.
document.addEventListener("focusout", async (ev) => {
  const ta = ev.target;
  if (!C || !ta.matches || !ta.matches("textarea[data-daynote]")) return;
  const { tank, day } = ta.dataset, text = ta.value.trim();
  const cur = st().dayNotes.find((n) => n.tank_id === tank && n.day === day);
  if ((cur?.notes || "") === text) return;
  try {
    if (!text && cur) { await db.deleteDayNote(cur.id); st().dayNotes = st().dayNotes.filter((n) => n.id !== cur.id); }
    else if (text) { const row = await db.saveDayNote({ user_id: st().user.id, tank_id: tank, day, notes: text, updated_at: new Date().toISOString() }); st().dayNotes = [...st().dayNotes.filter((n) => !(n.tank_id === tank && n.day === day)), row]; }
    C.toast("Note saved");
  } catch (e) { C.toast(e.message || "Could not save the note", true); }
});
