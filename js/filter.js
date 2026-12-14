// Canister filter diagram (coarse sponge column plus media baskets), per-basket history and the filter service sheet.
import { db } from "./db.js";
import * as T from "./tasks.js";
import * as MD from "./media.js";

let C = null;
export function init(ctx) { C = ctx; }
const st = () => C.state;
const esc = (s) => C.esc(s);

export async function load() { st().mediaChanges = await db.mediaChanges(); }

export const MEDIA_TYPES = ["Coarse sponge", "Fine sponge", "Ceramic rings", "Bio balls", "Lava rock", "Activated carbon", "Purigen", "Filter floss", "Zeolite", "Phosphate remover", "Other"];
const MEDIA_COL = { "Coarse sponge": "#8FA050", "Fine sponge": "#B9C46E", "Ceramic rings": "#D4825C", "Bio balls": "#A86BE0", "Lava rock": "#8a6358", "Activated carbon": "#2b2233", "Purigen": "#E3A57A", "Filter floss": "#EDE6F2", "Zeolite": "#C9B7DA", "Phosphate remover": "#5FB3A8", "Other": "#9378BC" };
const colOf = (m) => MEDIA_COL[m.media_type] || MEDIA_COL.Other;
const dark = (hex) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return 0.299 * r + 0.587 * g + 0.114 * b < 140; };
const ACTIONS = [["none", "No change"], ["replaced", "Replaced"], ["cleaned", "Rinsed or cleaned"], ["topped_up", "Topped up"], ["added", "Added media"], ["removed", "Removed media"]];
const actLabel = (a) => (ACTIONS.find((x) => x[0] === a) || [0, a])[1];
const today = () => C.todayISO();

export const basketCount = (e) => e.trays || 4;
const mediaAt = (e, level) => st().media.filter((m) => m.equipment_id === e.id && m.level === level && !m.removed_on);
const pastAt = (e, level) => st().media.filter((m) => m.equipment_id === e.id && m.level === level && m.removed_on).sort((a, b) => b.removed_on.localeCompare(a.removed_on));
const posTitle = (lv) => (lv === 0 ? "Coarse sponge" : "Basket " + lv);
const daysSince = (iso) => Math.round((new Date(today() + "T00:00:00") - new Date(iso + "T00:00:00")) / T.DAY);
const ago = (iso) => { if (!iso) return "never recorded"; const d = daysSince(iso); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 60 ? d + " days ago" : Math.round(d / 30) + " months ago"; };

export function lastChanged(e, level) {
  const dates = st().mediaChanges.filter((m) => m.equipment_id === e.id && m.level === level && ["replaced", "added", "cleaned"].includes(m.action)).map((m) => m.changed_on);
  mediaAt(e, level).forEach((m) => m.installed_on && dates.push(m.installed_on));
  return dates.sort().pop() || null;
}
function dueState(e, level) {
  let worst = "";
  for (const m of mediaAt(e, level)) {
    if (!m.installed_on || !m.replace_every_days) continue;
    const left = m.replace_every_days - daysSince(m.installed_on);
    if (left < 0) return "over"; if (left <= 7) worst = "soon";
  }
  return worst;
}

/* -------------------------------------------------------------- diagram */
export function filterSvg(e, { mini = false } = {}) {
  const n = basketCount(e), coarse = !!e.has_coarse, id = "fx" + e.id.slice(0, 6);
  const top = 118, bottom = 394, gap = 6, h = (bottom - top - gap * (n - 1)) / n;
  const bx = coarse ? 128 : 66, bw = coarse ? 108 : 170;
  let g = "";
  const region = (lv, x, y, w, hh) => {
    const ms = mediaAt(e, lv), stt = dueState(e, lv);
    const stroke = stt === "over" ? "#E06A55" : stt === "soon" ? "#E3C46A" : "#7a5b97";
    let fill = "";
    if (!ms.length) fill = `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="9" fill="#3a2550" stroke="${stroke}" stroke-dasharray="5 4" stroke-width="1.6"/>`;
    else {
      const bh = hh / ms.length;
      fill = `<clipPath id="${id}c${lv}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="9"/></clipPath><g clip-path="url(#${id}c${lv})">${ms.map((m, i) => `<rect x="${x}" y="${y + i * bh}" width="${w}" height="${bh + 0.5}" fill="${colOf(m)}"/>`).join("")}${lv === 0 || ms.some((m) => /sponge|foam/i.test(m.media_type || "")) ? `<g fill="#000" opacity=".13">${Array.from({ length: Math.floor(hh / 16) * 3 }, (_, i) => `<circle cx="${x + 10 + ((i * 17) % (w - 14))}" cy="${y + 8 + ((i * 23) % (hh - 12))}" r="${2 + (i % 3)}"/>`).join("")}</g>` : ""}</g><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="9" fill="none" stroke="${stroke}" stroke-width="${stt ? 3 : 1.6}"/>`;
    }
    const label = ms.length ? ms.map((m) => m.name).join(", ") : "Empty";
    const badgeX = lv === 0 ? x + w / 2 : x + 20, badgeY = lv === 0 ? y + 24 : y + hh / 2;
    return `<g class="rgn" data-act="basket" data-id="${e.id}" data-level="${lv}" role="button" tabindex="0" aria-label="${esc(posTitle(lv))}: ${esc(label)}">${fill}
      <circle cx="${badgeX}" cy="${badgeY}" r="11" fill="#2C5AA0" stroke="#fff" stroke-opacity=".35"/><text x="${badgeX}" y="${badgeY + 4.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">${lv === 0 ? "S" : lv}</text></g>`;
  };
  if (coarse) g += region(0, 64, top, 52, bottom - top);
  for (let i = 0; i < n; i++) g += region(i + 1, bx, top + i * (h + gap), bw, h);
  const feet = [76, 118, 182, 224].map((x) => `<ellipse cx="${x}" cy="414" rx="9" ry="4" fill="#573A72"/>`).join("");
  const body = `<path d="M52 98 V62 Q52 40 76 40 H224 Q248 40 248 62 V98 Z" fill="#4a306a" stroke="#7a5b97" stroke-width="1.6"/>
    <rect x="92" y="14" width="34" height="28" rx="6" fill="#573A72" stroke="#7a5b97"/><rect x="174" y="14" width="34" height="28" rx="6" fill="#573A72" stroke="#7a5b97"/>
    <rect x="40" y="66" width="13" height="34" rx="5" fill="#9378BC"/><rect x="247" y="66" width="13" height="34" rx="5" fill="#9378BC"/>
    <rect x="48" y="98" width="204" height="10" rx="4" fill="#6b4a88"/>
    <rect x="52" y="108" width="196" height="298" rx="22" fill="#2f1d42" stroke="#7a5b97" stroke-width="1.8"/>${feet}`;
  if (mini) return `<svg class="minifilter" viewBox="40 8 220 412" aria-hidden="true">${body}${coarse ? miniBand(e, 0, 64, 52, top, bottom - top) : ""}${Array.from({ length: n }, (_, i) => miniBand(e, i + 1, bx, bw, top + i * (h + gap), h)).join("")}</svg>`;
  return `<svg class="filtersvg" viewBox="30 6 240 420" role="group" aria-label="${esc(e.name)} diagram">${body}${g}</svg>`;
}
function miniBand(e, lv, x, w, y, h) {
  const ms = mediaAt(e, lv);
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${ms.length ? colOf(ms[0]) : "#3a2550"}"/>`;
}

/* ------------------------------------------------------- equipment page */
function legend(e) {
  const types = [...new Set(st().media.filter((m) => m.equipment_id === e.id && !m.removed_on).map((m) => m.media_type || "Other"))];
  return `<div class="legend2">${types.length ? types.map((k) => `<span><i style="background:${MEDIA_COL[k] || MEDIA_COL.Other}"></i>${esc(k)}</span>`).join("") : "<span>No media recorded yet</span>"}</div>`;
}
export function miniOf(e) { return e.kind === "filter" ? filterSvg(e, { mini: true }) : kindIcon(e.kind); }
export function kindIcon(k) {
  const p = {
    heater: '<rect x="20" y="4" width="8" height="40" rx="4"/><path d="M24 14l-4 4 8 4-8 4 8 4-4 4"/>',
    light: '<rect x="6" y="10" width="36" height="8" rx="3"/><path d="M12 24v8M24 24v12M36 24v8"/>',
    pump: '<circle cx="24" cy="24" r="14"/><path d="M24 14a10 10 0 018 6M24 34a10 10 0 01-8-6"/>',
    co2: '<rect x="14" y="14" width="20" height="30" rx="5"/><path d="M20 14V8h8v6"/><circle cx="38" cy="10" r="2"/><circle cx="42" cy="18" r="1.6"/>',
    air: '<rect x="8" y="22" width="32" height="20" rx="5"/><circle cx="18" cy="12" r="3"/><circle cx="28" cy="8" r="2"/><circle cx="34" cy="15" r="2.4"/>',
    thermometer: '<rect x="20" y="4" width="8" height="30" rx="4"/><circle cx="24" cy="38" r="6"/>',
    filter: '<rect x="12" y="10" width="24" height="34" rx="6"/><path d="M16 4h16M12 22h24M12 32h24"/>',
    other: '<rect x="10" y="10" width="28" height="28" rx="6"/>',
  }[k] || '<rect x="10" y="10" width="28" height="28" rx="6"/>';
  return `<svg class="kindicon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

export function equipSection(e) {
  const n = basketCount(e), pos = (e.has_coarse ? [0] : []).concat(Array.from({ length: n }, (_, i) => i + 1));
  const row = (lv) => {
    const ms = mediaAt(e, lv), stt = dueState(e, lv), photos = st().attachments.filter((a) => a.equipment_id === e.id && a.level === lv).length;
    const changes = st().mediaChanges.filter((m) => m.equipment_id === e.id && m.level === lv).length;
    return `<button class="mrow" data-act="basket" data-id="${e.id}" data-level="${lv}"><span class="bdg">${lv === 0 ? "S" : lv}</span><span style="flex:1;min-width:0;text-align:left"><b>${esc(posTitle(lv))}</b><small>${ms.length ? esc(ms.map((m) => m.name).join(", ")) : "Empty"}</small><small>Last changed ${esc(ago(lastChanged(e, lv)))}${photos ? " - " + photos + " photo" + (photos === 1 ? "" : "s") : ""}${changes ? " - " + changes + " in history" : ""}</small></span>${stt === "over" ? `<span class="stchip st-high">Replace</span>` : stt === "soon" ? `<span class="stchip st-low">Soon</span>` : ""}<span class="end">&rsaquo;</span></button>`;
  };
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Filter diagram</span><button class="btn primary sm" data-act="svc-open" data-id="${e.id}">Log a media change</button></div>
  <div class="card filtercard"><div class="fdiag">${filterSvg(e)}</div>
    <div class="fside"><p class="hint" style="margin:0 0 8px">Tap the coarse sponge or any basket to see what is in it, its history and its photos.</p>
    <div class="sub" style="margin-bottom:6px">Baskets</div><div style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><button class="iconbtn sm" data-act="tray-rm" data-id="${e.id}" aria-label="Fewer baskets">&minus;</button><b>${n}</b><button class="iconbtn sm" data-act="tray-add" data-id="${e.id}" aria-label="More baskets">+</button></div>
    <label class="check" style="min-height:36px"><input type="checkbox" data-coarse="${e.id}" ${e.has_coarse ? "checked" : ""}> Coarse sponge column</label>
    ${legend(e)}</div></div>
  <div class="list" style="margin-top:10px">${pos.map(row).join("")}</div>
  ${st().media.some((m) => m.equipment_id === e.id && m.level > n) ? `<p class="hint warn">Some media sits above basket ${n}. Add baskets to see it.</p>` : ""}`;
}

/* ----------------------------------------------------------- basket sheet */
function historyOf(e, lv) {
  const items = [];
  const ch = st().mediaChanges.filter((m) => m.equipment_id === e.id && m.level === lv);
  ch.forEach((m) => items.push({ date: m.changed_on, kind: "change", m }));
  const has = (d, name, acts) => ch.some((m) => m.changed_on === d && (m.media_name || "").toLowerCase() === (name || "").toLowerCase() && acts.includes(m.action));
  st().media.filter((m) => m.equipment_id === e.id && m.level === lv).forEach((m) => {
    if (m.installed_on && !has(m.installed_on, m.name, ["added", "replaced"])) items.push({ date: m.installed_on, kind: "install", m });
    if (m.removed_on && !has(m.removed_on, m.name, ["removed", "replaced"])) items.push({ date: m.removed_on, kind: "removed", m });
  });
  const byDay = {};
  st().attachments.filter((a) => a.equipment_id === e.id && a.level === lv).forEach((a) => (byDay[a.day] = byDay[a.day] || []).push(a));
  const days = [...new Set([...items.map((i) => i.date), ...Object.keys(byDay)])].sort().reverse();
  return days.map((d) => ({ date: d, items: items.filter((i) => i.date === d), photos: byDay[d] || [] }));
}
const histLine = (i) => i.kind === "change"
  ? `<div class="hl" role="button" tabindex="0" data-hc="${i.m.id}">${i.m.action === "removed" ? `<span class="chg-rm">Removed</span>` : i.m.action === "added" ? `<span class="chg-add">Added</span>` : esc(actLabel(i.m.action))}${i.m.media_name ? " - " + esc(i.m.media_name) : ""}${i.m.note ? `<div class="sub">${esc(i.m.note)}</div>` : ""}</div>`
  : i.kind === "install" ? `<div class="hl" role="button" tabindex="0" data-hm="${i.m.id}"><span class="chg-add">Added</span> - ${esc(i.m.name)}</div>` : `<div class="hl" role="button" tabindex="0" data-hm="${i.m.id}"><span class="chg-rm">Removed</span> - ${esc(i.m.name)}</div>`;

export function openBasket(equipId, lv) {
  const e = st().equipment.find((x) => x.id === equipId);
  if (!e) return;
  const ms = mediaAt(e, lv), hist = historyOf(e, lv);
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">${esc(posTitle(lv))}</h2></div><div class="body">
    <div class="sub" style="margin-bottom:6px">${esc(e.name)} - last changed ${esc(ago(lastChanged(e, lv)))}</div>
    <div class="dsec">In it now</div>
    ${ms.length ? ms.map((m) => `<button class="mrow" data-media="${m.id}"><i class="mcol" style="background:${colOf(m)}"></i><span style="flex:1;text-align:left"><b>${esc(m.name)}</b><small>${esc(m.media_type || "")}${m.installed_on ? " - installed " + esc(C.prettyDate(m.installed_on)) : ""}${m.replace_every_days ? " - replace every " + m.replace_every_days + " days" : ""}</small></span><span class="end">${C.ICON.edit}</span></button>`).join("") : `<div class="sub">Nothing recorded here yet.</div>`}
    ${pastAt(e, lv).length ? `<div class="dsec">Previously in it</div>${pastAt(e, lv).map((m) => `<button class="mrow" data-media="${m.id}" style="opacity:.85"><i class="mcol" style="background:${colOf(m)}"></i><span style="flex:1;text-align:left"><b>${esc(m.name)}</b><small>${esc(m.media_type || "")}${m.installed_on ? " - " + esc(C.prettyDate(m.installed_on)) : ""} to ${esc(C.prettyDate(m.removed_on))}</small></span><span class="end">${C.ICON.edit}</span></button>`).join("")}` : ""}
    <div class="row-btns" style="margin:10px 0 4px"><button class="btn secondary sm" data-addmedia>Add media</button><button class="btn primary sm" data-svc>Log a change</button><button class="btn ghost sm" data-addphoto>Add photos</button></div>
    <div class="dsec">History <span class="sub" style="text-transform:none;letter-spacing:0">(tap an entry or photo to edit it)</span></div>
    ${hist.length ? hist.map((h) => `<div class="hrow"><div class="hd"><b>${esc(C.prettyDate(h.date))}</b><span class="sub">${esc(ago(h.date))}</span></div>
      ${h.items.map(histLine).join("")}
      ${MD.thumbsHtml(h.photos)}</div>`).join("") : `<div class="sub">No history yet. Log a change and add a photo of the basket to start one.</div>`}</div>`;
  C.hydratePhotos();
  const q = (sel) => s.root.querySelector(sel);
  q("[data-x]").onclick = s.close;
  s.root.querySelectorAll("[data-media]").forEach((b) => (b.onclick = () => { s.close(); editMedia(b.dataset.media); }));
  s.root.querySelectorAll("[data-hc]").forEach((b) => (b.onclick = () => { s.close(); editChange(b.dataset.hc); }));
  s.root.querySelectorAll("[data-hm]").forEach((b) => (b.onclick = () => { s.close(); editMedia(b.dataset.hm); }));
  q("[data-addmedia]").onclick = () => { s.close(); editMedia(null, e.id, lv); };
  q("[data-svc]").onclick = () => { s.close(); openService(e.id, { level: lv }); };
  q("[data-addphoto]").onclick = async () => {
    const files = await MD.pickFiles(); if (!files.length) return;
    C.toast("Uploading..."); await MD.addAttachments({ tank_id: e.tank_id, day: today(), equipment_id: e.id, level: lv }, files);
    s.close(); C.render(); openBasket(e.id, lv);
  };
}

/* ---------------------------------------------------------------- service */
export function openService(equipId, { tankId, logId = null, day = null, level = null } = {}) {
  let e = st().equipment.find((x) => x.id === equipId);
  if (!e) { const fl = st().equipment.filter((x) => x.kind === "filter" && x.tank_id === (tankId || C.activeTank()?.id)); e = fl[0]; }
  if (!e) { C.toast("Add a filter to this tank first", true); return; }
  const n = basketCount(e), lvls = (e.has_coarse ? [0] : []).concat(Array.from({ length: n }, (_, i) => i + 1));
  // items = new media going in (several allowed); out = ids of current media leaving
  const pos = lvls.map((lv) => ({ lv, action: lv === level ? "replaced" : "none", items: [{ name: "", type: "" }], out: new Set(mediaAt(e, lv).map((m) => m.id)), note: "", files: [] }));
  const s = C.sheet("");
  const NEW = ["replaced", "added"];
  const typeOpts = (t) => `<option value="">Type</option>${MEDIA_TYPES.map((x) => `<option ${t === x ? "selected" : ""}>${x}</option>`).join("")}`;
  const body = (p) => {
    const cur = mediaAt(e, p.lv), showOut = ["replaced", "removed"].includes(p.action) && cur.length;
    return `${showOut ? `<div class="sub" style="margin:2px 0">${p.action === "replaced" ? "Taking out (kept in the history)" : "Removing"}</div>${cur.map((m) => `<label class="check" style="min-height:32px"><input type="checkbox" data-out="${m.id}" ${p.out.has(m.id) ? "checked" : ""}> ${esc(m.name)}${m.media_type ? ` <span class="sub">(${esc(m.media_type)})</span>` : ""}</label>`).join("")}` : ""}
      ${NEW.includes(p.action) ? `<div class="sub" style="margin:6px 0 2px">${p.action === "replaced" ? "Putting in" : "Adding"}${p.action === "replaced" && cur.length ? " (leave blank to put the same media back)" : ""}</div>${p.items.map((it, i) => `<div class="grid2 itrow" data-i="${i}"><input class="input nm" placeholder="Media name" value="${esc(it.name)}"><select class="select nt">${typeOpts(it.type)}</select></div>`).join("")}<button class="btn ghost sm addrow" type="button">+ Add another media type</button>` : ""}
      <input class="input note" placeholder="Note (optional)" value="${esc(p.note)}"><button class="btn ghost sm ph" type="button">${p.files.length ? p.files.length + " photo" + (p.files.length === 1 ? "" : "s") : "Add photos of this basket"}</button>`;
  };
  const card = (p) => `<div class="svc ${p.action !== "none" ? "on" : ""}" data-lv="${p.lv}"><div class="svch"><span class="bdg">${p.lv === 0 ? "S" : p.lv}</span><div style="flex:1;min-width:0"><b>${esc(posTitle(p.lv))}</b><div class="sub">${esc(mediaAt(e, p.lv).map((m) => m.name).join(", ") || "Empty")}</div></div>
    <select class="select act" aria-label="What was done">${ACTIONS.map(([v, l]) => `<option value="${v}" ${p.action === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="svcb" ${p.action === "none" ? "hidden" : ""}>${body(p)}</div></div>`;
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">Log a media change</h2></div><div class="body">
    <p class="lead" style="margin-bottom:8px">${esc(e.name)}. Set what you did to each part. Old media stays in the basket history, and a basket can hold several media types.</p>
    <div class="field"><label>Date</label><input class="input" id="sv-date" type="date" max="${today()}" value="${esc(day || today())}"></div>
    <div id="svc-list">${pos.map(card).join("")}</div></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="sv-save">Save</button></div>`;
  const R = s.root;
  R.querySelector("[data-x]").onclick = s.close; R.querySelector("[data-x2]").onclick = s.close;
  const wire = (el) => {
    const p = pos.find((x) => x.lv === +el.dataset.lv), box = el.querySelector(".svcb");
    const redraw = () => { el.classList.toggle("on", p.action !== "none"); box.hidden = p.action === "none"; box.innerHTML = body(p); wireBody(); };
    const wireBody = () => {
      box.querySelectorAll("[data-out]").forEach((c) => (c.onchange = () => (c.checked ? p.out.add(c.dataset.out) : p.out.delete(c.dataset.out))));
      box.querySelectorAll(".itrow").forEach((r) => { const it = p.items[+r.dataset.i]; r.querySelector(".nm").oninput = (ev) => (it.name = ev.target.value); r.querySelector(".nt").onchange = (ev) => (it.type = ev.target.value); });
      const ar = box.querySelector(".addrow"); if (ar) ar.onclick = () => { p.items.push({ name: "", type: "" }); redraw(); };
      box.querySelector(".note").oninput = (ev) => (p.note = ev.target.value);
      box.querySelector(".ph").onclick = async (ev) => { const f = await MD.pickFiles(); if (f.length) { p.files = f; if (p.action === "none") { p.action = "cleaned"; el.querySelector(".act").value = "cleaned"; redraw(); } else ev.target.textContent = f.length + " photo" + (f.length === 1 ? "" : "s"); } };
    };
    el.querySelector(".act").onchange = (ev) => { p.action = ev.target.value; redraw(); };
    wireBody();
  };
  R.querySelectorAll(".svc").forEach(wire);
  R.querySelector("#sv-save").onclick = async (ev) => {
    const date = C.val(R, "sv-date") || today();
    const act = pos.filter((p) => p.action !== "none" || p.files.length);
    if (!act.length) return C.toast("Pick what you did to at least one part", true);
    ev.target.disabled = true; ev.target.textContent = "Saving...";
    try {
      let lid = logId;
      if (!lid) {
        const done_at = date === today() ? new Date().toISOString() : new Date(date + "T12:00:00").toISOString();
        const [row] = await db.addLogs([{ tank_id: e.tank_id, task_id: null, task_name: "Filter service", category: "filter", done_at, notes: act.map((p) => posTitle(p.lv) + ": " + actLabel(p.action === "none" ? "cleaned" : p.action).toLowerCase()).join(", ") }]);
        st().logs.push(row); lid = row.id;
      }
      const changes = [], mk = (lv, action, name, type, note) => changes.push({ equipment_id: e.id, level: lv, log_id: lid, changed_on: date, action, media_name: name || null, media_type: type || null, note: note || null });
      for (const p of act) {
        const act2 = p.action === "none" ? "cleaned" : p.action, here = mediaAt(e, p.lv), note = p.note.trim();
        const typed = p.items.filter((i) => i.name.trim() || i.type);
        const retire = async (list) => { for (const m of list) { const up = await db.updateMedia(m.id, { removed_on: date }); st().media = st().media.map((x) => (x.id === up.id ? up : x)); } };
        const put = async (list) => { for (const i of list) { const nm = await db.addMedia({ equipment_id: e.id, level: p.lv, name: i.name.trim() || i.type, media_type: i.type || null, installed_on: date, replace_every_days: i.every || null }); st().media.push(nm); mk(p.lv, "added", nm.name, nm.media_type, note); } };
        if (act2 === "replaced") {
          const out = here.filter((m) => p.out.has(m.id));
          if (!out.length && !typed.length) throw new Error(`Pick what came out of ${posTitle(p.lv).toLowerCase()} or name what went in`);
          await retire(out); out.forEach((m) => mk(p.lv, "removed", m.name, m.media_type, note));
          // nothing typed: the same media goes back in, as a fresh install
          await put(typed.length ? typed : out.map((m) => ({ name: m.name, type: m.media_type || "", every: m.replace_every_days })));
        } else if (act2 === "added") {
          if (!typed.length) throw new Error(`Name the media you added to ${posTitle(p.lv).toLowerCase()}`);
          await put(typed);
        } else if (act2 === "removed") {
          const out = here.filter((m) => p.out.has(m.id));
          if (!out.length) throw new Error(`Pick what you removed from ${posTitle(p.lv).toLowerCase()}`);
          await retire(out); out.forEach((m) => mk(p.lv, "removed", m.name, m.media_type, note));
        } else {
          mk(p.lv, act2, here.map((m) => m.name).join(", "), null, note);
          if (act2 === "cleaned" || act2 === "topped_up") for (const m of here) { /* a rinse resets nothing: install date stays */ }
        }
      }
      st().mediaChanges.push(...(await db.addMediaChanges(changes)));
      for (const p of act) if (p.files.length) await MD.addAttachments({ tank_id: e.tank_id, day: date, log_id: lid, equipment_id: e.id, level: p.lv }, p.files);
      s.close(); C.render(); C.toast("Media change saved");
    } catch (er) { C.toast(er.message || "Could not save", true); ev.target.disabled = false; ev.target.textContent = "Save"; }
  };
}

/* ------------------------------------------------- history entry editing */
// Keeps the media records in step when an "added" or "removed" history entry is changed (and the other way round).
async function syncMedia(equipId, level, oldName, oldDate, action, patch) {
  const key = action === "removed" ? "removed_on" : "installed_on";
  const rows = st().media.filter((m) => m.equipment_id === equipId && m.level === level && (m.name || "").toLowerCase() === (oldName || "").toLowerCase() && m[key] === oldDate);
  for (const m of rows) { const up = await db.updateMedia(m.id, patch); st().media = st().media.map((x) => (x.id === up.id ? up : x)); }
}
export function editChange(id) {
  const c = st().mediaChanges.find((x) => x.id === id);
  if (!c) return;
  const e = st().equipment.find((x) => x.id === c.equipment_id); if (!e) return;
  const n = Math.max(basketCount(e), c.level), lvls = (e.has_coarse || c.level === 0 ? [0] : []).concat(Array.from({ length: n }, (_, i) => i + 1));
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">Edit history entry</h2></div><div class="body">
    <div class="grid2"><div class="field"><label>Date</label><input class="input" id="c-date" type="date" max="${today()}" value="${esc(c.changed_on)}"></div>
    <div class="field"><label>Where</label><select class="select" id="c-lv">${lvls.map((i) => `<option value="${i}" ${c.level === i ? "selected" : ""}>${posTitle(i)}</option>`).join("")}</select></div></div>
    <div class="field"><label>What happened</label><select class="select" id="c-act">${ACTIONS.filter((a) => a[0] !== "none").map(([v, l]) => `<option value="${v}" ${c.action === v ? "selected" : ""}>${v === "added" ? "Added media" : v === "removed" ? "Removed media" : l}</option>`).join("")}${c.action === "replaced" ? "" : ""}</select></div>
    <div class="grid2"><div class="field"><label>Media name</label><input class="input" id="c-name" value="${esc(c.media_name || "")}"></div>
    <div class="field"><label>Type</label><select class="select" id="c-type"><option value="">None</option>${MEDIA_TYPES.map((t) => `<option ${c.media_type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
    <div class="field"><label>Note</label><input class="input" id="c-note" value="${esc(c.note || "")}"></div>
    <button class="btn danger" id="c-del">Delete this entry</button></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="c-save">Save</button></div>`;
  const R = s.root; R.querySelector("[data-x]").onclick = s.close; R.querySelector("[data-x2]").onclick = s.close;
  R.querySelector("#c-save").onclick = async (ev) => {
    const row = { changed_on: C.val(R, "c-date") || c.changed_on, level: parseInt(C.val(R, "c-lv"), 10), action: C.val(R, "c-act"), media_name: C.val(R, "c-name").trim() || null, media_type: C.val(R, "c-type") || null, note: C.val(R, "c-note").trim() || null };
    ev.target.disabled = true;
    try {
      const up = await db.updateMediaChange(c.id, row); st().mediaChanges = st().mediaChanges.map((x) => (x.id === c.id ? up : x));
      if (["added", "removed"].includes(c.action) && c.action === row.action) {
        const patch = {}; const key = c.action === "removed" ? "removed_on" : "installed_on";
        patch[key] = row.changed_on; if (row.media_name && row.media_name !== c.media_name) patch.name = row.media_name; if (row.media_type !== c.media_type) patch.media_type = row.media_type; if (row.level !== c.level) patch.level = row.level;
        await syncMedia(c.equipment_id, c.level, c.media_name, c.changed_on, c.action, patch);
      }
      s.close(); C.render(); C.toast("History updated"); openBasket(e.id, row.level);
    } catch (er) { C.toast(er.message || "Could not save", true); ev.target.disabled = false; }
  };
  R.querySelector("#c-del").onclick = async () => {
    const tied = ["added", "removed"].includes(c.action) && st().media.some((m) => m.equipment_id === c.equipment_id && m.level === c.level && (m.name || "").toLowerCase() === (c.media_name || "").toLowerCase() && m[c.action === "removed" ? "removed_on" : "installed_on"] === c.changed_on);
    if (!confirm(tied ? (c.action === "removed" ? "Delete this entry? The media goes back to being in the basket." : "Delete this entry and the matching media record? The media is removed from the basket records too.") : "Delete this history entry?")) return;
    try {
      await db.deleteMediaChange(c.id); st().mediaChanges = st().mediaChanges.filter((x) => x.id !== c.id);
      if (tied) for (const m of st().media.filter((m) => m.equipment_id === c.equipment_id && m.level === c.level && (m.name || "").toLowerCase() === (c.media_name || "").toLowerCase() && m[c.action === "removed" ? "removed_on" : "installed_on"] === c.changed_on)) {
        if (c.action === "removed") { const up = await db.updateMedia(m.id, { removed_on: null }); st().media = st().media.map((x) => (x.id === up.id ? up : x)); }
        else { await db.deleteMedia(m.id); st().media = st().media.filter((x) => x.id !== m.id); }
      }
      s.close(); C.render(); C.toast("Entry deleted"); openBasket(e.id, c.level);
    } catch (er) { C.toast(er.message || "Could not delete", true); }
  };
}

/* ------------------------------------------------------------ media rows */
export function editMedia(id, equipId, level) {
  const m = id ? st().media.find((x) => x.id === id) : null;
  const e = st().equipment.find((x) => x.id === (m ? m.equipment_id : equipId));
  if (!e) return;
  const n = Math.max(basketCount(e), m ? m.level : level || 1);
  const d = m ? { ...m } : { level: level ?? 1, name: "", media_type: "", installed_on: today(), replace_every_days: "", notes: "" };
  const s = C.sheet("");
  const lvls = (e.has_coarse || d.level === 0 ? [0] : []).concat(Array.from({ length: n }, (_, i) => i + 1));
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">${m ? "Edit media" : "Add filter media"}</h2></div><div class="body">
    <div class="grid2"><div class="field"><label>Where</label><select class="select" id="m-level">${lvls.map((i) => `<option value="${i}" ${d.level === i ? "selected" : ""}>${posTitle(i)}</option>`).join("")}</select></div>
    <div class="field"><label>Type</label><select class="select" id="m-type"><option value="">Choose</option>${MEDIA_TYPES.map((t) => `<option ${d.media_type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
    <div class="field"><label>Name (brand or detail)</label><input class="input" id="m-name" placeholder="Eheim Substrat Pro" value="${esc(d.name)}"></div>
    <div class="grid2"><div class="field"><label>Installed on</label><input class="input" id="m-inst" type="date" max="${today()}" value="${esc(d.installed_on || "")}"></div>
    <div class="field"><label>Replace every (days)</label><input class="input" id="m-days" type="number" inputmode="numeric" min="1" placeholder="Optional" value="${esc(d.replace_every_days ?? "")}"></div></div>
    ${m ? `<div class="field"><label>Removed on (leave blank if still in the basket)</label><input class="input" id="m-rem" type="date" max="${today()}" value="${esc(m.removed_on || "")}"></div>` : ""}
    <div class="field"><label>Notes</label><textarea class="textarea" id="m-notes">${esc(d.notes || "")}</textarea></div>
    ${m && !m.removed_on ? `<button class="btn ghost" id="m-del">Mark as removed today</button>` : ""}
    ${m ? `<button class="btn danger" id="m-erase" style="margin-top:8px">Delete this record</button>` : ""}</div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="m-save">Save</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close; s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#m-save").onclick = async (ev) => {
    const r = s.root, type = C.val(r, "m-type"), name = C.val(r, "m-name").trim() || type;
    if (!name) return C.toast("Pick a type or type a name", true);
    const days = parseInt(C.val(r, "m-days"), 10);
    const row = { equipment_id: e.id, level: parseInt(C.val(r, "m-level"), 10), name, media_type: type || null, installed_on: C.val(r, "m-inst") || null, replace_every_days: Number.isFinite(days) && days > 0 ? days : null, notes: C.val(r, "m-notes").trim() || null };
    if (m) row.removed_on = C.val(r, "m-rem") || null;
    ev.target.disabled = true;
    try {
      if (m) {
        const up = await db.updateMedia(m.id, row); st().media = st().media.map((x) => (x.id === m.id ? up : x));
        // keep the matching "added" and "removed" history entries in step
        for (const [act, key] of [["added", "installed_on"], ["removed", "removed_on"]]) {
          if (m[key] && (m[key] !== row[key] || m.name !== row.name || m.level !== row.level || (m.media_type || null) !== row.media_type)) {
            const hit = st().mediaChanges.filter((c) => c.equipment_id === m.equipment_id && c.level === m.level && c.action === act && c.changed_on === m[key] && (c.media_name || "").toLowerCase() === (m.name || "").toLowerCase());
            for (const c of hit) { const u2 = await db.updateMediaChange(c.id, row[key] ? { changed_on: row[key], media_name: row.name, media_type: row.media_type, level: row.level } : { media_name: row.name, media_type: row.media_type, level: row.level }); st().mediaChanges = st().mediaChanges.map((x) => (x.id === c.id ? u2 : x)); }
          }
        }
      }
      else st().media.push(await db.addMedia(row));
      s.close(); C.render(); C.toast("Saved");
    } catch (er) { C.toast(er.message || "Could not save", true); ev.target.disabled = false; }
  };
  const er = s.root.querySelector("#m-erase");
  if (er) er.onclick = async () => {
    if (!confirm("Delete this media record and its history entries? This cannot be undone.")) return;
    try {
      for (const c of st().mediaChanges.filter((c) => c.equipment_id === m.equipment_id && c.level === m.level && (c.media_name || "").toLowerCase() === (m.name || "").toLowerCase() && ((c.action === "added" && c.changed_on === m.installed_on) || (c.action === "removed" && c.changed_on === m.removed_on)))) await db.deleteMediaChange(c.id);
      st().mediaChanges = st().mediaChanges.filter((c) => !(c.equipment_id === m.equipment_id && c.level === m.level && (c.media_name || "").toLowerCase() === (m.name || "").toLowerCase() && ((c.action === "added" && c.changed_on === m.installed_on) || (c.action === "removed" && c.changed_on === m.removed_on))));
      await db.deleteMedia(m.id); st().media = st().media.filter((x) => x.id !== m.id);
      s.close(); C.render(); C.toast("Record deleted");
    } catch (e2) { C.toast(e2.message || "Could not delete", true); }
  };
  const del = s.root.querySelector("#m-del");
  if (del) del.onclick = async () => {
    if (!confirm("Mark this media as removed today? It stays in the basket history.")) return;
    try {
      const date = today(), up = await db.updateMedia(m.id, { removed_on: date });
      st().media = st().media.map((x) => (x.id === m.id ? up : x));
      st().mediaChanges.push(...(await db.addMediaChanges([{ equipment_id: m.equipment_id, level: m.level, changed_on: date, action: "removed", media_name: m.name, media_type: m.media_type || null }])));
      s.close(); C.render(); C.toast("Marked as removed");
    } catch (er) { C.toast(er.message || "Could not update", true); }
  };
}

async function setTrays(id, delta) {
  const e = st().equipment.find((x) => x.id === id);
  if (!e) return;
  const n = Math.max(1, Math.min(12, basketCount(e) + delta));
  if (delta < 0 && st().media.some((m) => m.equipment_id === id && m.level > n) && !confirm("Media in the last basket stays saved but hidden until you add the basket back. Continue?")) return;
  try { const up = await db.updateEquipment(id, { trays: n }); st().equipment = st().equipment.map((x) => (x.id === id ? up : x)); C.render(); }
  catch (er) { C.toast(er.message || "Could not update", true); }
}

export async function onAct(act, a) {
  const d = a.dataset;
  if (act === "basket") return openBasket(d.id, +d.level), true;
  if (act === "svc-open") return openService(d.id), true;
  if (act === "tray-add") return setTrays(d.id, 1), true;
  if (act === "tray-rm") return setTrays(d.id, -1), true;
  return false;
}
document.addEventListener("change", async (ev) => {
  const c = ev.target;
  if (!C || !c.matches || !c.matches("[data-coarse]")) return;
  try { const up = await db.updateEquipment(c.dataset.coarse, { has_coarse: c.checked }); st().equipment = st().equipment.map((x) => (x.id === up.id ? up : x)); C.render(); }
  catch (er) { C.toast(er.message || "Could not update", true); }
});
document.addEventListener("keydown", (ev) => { const g = ev.target.closest && ev.target.closest(".rgn"); if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); g.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
