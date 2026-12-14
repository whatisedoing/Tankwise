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
const mediaAt = (e, level) => st().media.filter((m) => m.equipment_id === e.id && m.level === level);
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
    const first = ms[0] ? colOf(ms[0]) : "#3a2550", txt = dark(first) ? "#F1ECF6" : "#2a1a38";
    const label = ms.length ? ms.map((m) => m.name).join(", ") : "Empty";
    const lines = label.length > 22 ? [label.slice(0, 21) + "...", ""] : [label];
    const badgeX = lv === 0 ? x + w / 2 : x + 20, badgeY = lv === 0 ? y + 24 : y + hh / 2;
    return `<g class="rgn" data-act="basket" data-id="${e.id}" data-level="${lv}" role="button" tabindex="0" aria-label="${esc(posTitle(lv))}: ${esc(label)}">${fill}
      <circle cx="${badgeX}" cy="${badgeY}" r="11" fill="#2C5AA0"/><text x="${badgeX}" y="${badgeY + 4.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">${lv === 0 ? "S" : lv}</text>
      ${lv === 0 ? `<text transform="translate(${x + w / 2 + 4} ${y + hh / 2 + 10}) rotate(-90)" text-anchor="middle" font-size="11" font-weight="700" fill="${txt}">${esc(ms.length ? label.slice(0, 26) : "Coarse sponge")}</text>` : `<text x="${x + 38}" y="${y + hh / 2 + 4}" font-size="${hh < 50 ? 10 : 11.5}" font-weight="700" fill="${txt}">${esc(lines[0])}</text>`}</g>`;
  };
  if (coarse) g += region(0, 64, top, 52, bottom - top);
  for (let i = 0; i < n; i++) g += region(i + 1, bx, top + i * (h + gap), bw, h);
  const feet = [76, 118, 182, 224].map((x) => `<ellipse cx="${x}" cy="414" rx="9" ry="4" fill="#573A72"/>`).join("");
  const body = `<path d="M52 98 V62 Q52 40 76 40 H224 Q248 40 248 62 V98 Z" fill="#4a306a" stroke="#7a5b97" stroke-width="1.6"/>
    <rect x="92" y="14" width="34" height="28" rx="6" fill="#573A72" stroke="#7a5b97"/><rect x="174" y="14" width="34" height="28" rx="6" fill="#573A72" stroke="#7a5b97"/>
    <rect x="40" y="66" width="13" height="34" rx="5" fill="#9378BC"/><rect x="247" y="66" width="13" height="34" rx="5" fill="#9378BC"/>
    <text x="150" y="76" text-anchor="middle" font-size="12" font-weight="800" fill="#C9B7DA" letter-spacing=".08em">${esc((e.brand || "").toUpperCase())} ${esc(e.model || "")}</text>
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
    <div class="legend2">${["Activated carbon", "Purigen", "Ceramic rings", "Coarse sponge", "Filter floss", "Phosphate remover"].map((k) => `<span><i style="background:${MEDIA_COL[k]}"></i>${k}</span>`).join("")}</div></div></div>
  <div class="list" style="margin-top:10px">${pos.map(row).join("")}</div>
  ${st().media.some((m) => m.equipment_id === e.id && m.level > n) ? `<p class="hint warn">Some media sits above basket ${n}. Add baskets to see it.</p>` : ""}`;
}

/* ----------------------------------------------------------- basket sheet */
function historyOf(e, lv) {
  const items = [];
  st().mediaChanges.filter((m) => m.equipment_id === e.id && m.level === lv).forEach((m) => items.push({ date: m.changed_on, kind: "change", m }));
  const seen = new Set(items.map((i) => i.date));
  mediaAt(e, lv).forEach((m) => { if (m.installed_on && !seen.has(m.installed_on)) items.push({ date: m.installed_on, kind: "install", m }); });
  const byDay = {};
  st().attachments.filter((a) => a.equipment_id === e.id && a.level === lv).forEach((a) => (byDay[a.day] = byDay[a.day] || []).push(a));
  const days = [...new Set([...items.map((i) => i.date), ...Object.keys(byDay)])].sort().reverse();
  return days.map((d) => ({ date: d, items: items.filter((i) => i.date === d), photos: byDay[d] || [] }));
}

export function openBasket(equipId, lv) {
  const e = st().equipment.find((x) => x.id === equipId);
  if (!e) return;
  const ms = mediaAt(e, lv), hist = historyOf(e, lv);
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">${esc(posTitle(lv))}</h2></div><div class="body">
    <div class="sub" style="margin-bottom:6px">${esc(e.name)} - last changed ${esc(ago(lastChanged(e, lv)))}</div>
    <div class="dsec">In it now</div>
    ${ms.length ? ms.map((m) => `<button class="mrow" data-media="${m.id}"><i class="mcol" style="background:${colOf(m)}"></i><span style="flex:1;text-align:left"><b>${esc(m.name)}</b><small>${esc(m.media_type || "")}${m.installed_on ? " - installed " + esc(C.prettyDate(m.installed_on)) : ""}${m.replace_every_days ? " - replace every " + m.replace_every_days + " days" : ""}</small></span><span class="end">${C.ICON.edit}</span></button>`).join("") : `<div class="sub">Nothing recorded here yet.</div>`}
    <div class="row-btns" style="margin:10px 0 4px"><button class="btn secondary sm" data-addmedia>Add media</button><button class="btn primary sm" data-svc>Log a change</button><button class="btn ghost sm" data-addphoto>Add photos</button></div>
    <div class="dsec">History</div>
    ${hist.length ? hist.map((h) => `<div class="hrow"><div class="hd"><b>${esc(C.prettyDate(h.date))}</b><span class="sub">${esc(ago(h.date))}</span></div>
      ${h.items.map((i) => i.kind === "change" ? `<div>${esc(actLabel(i.m.action))}${i.m.media_name ? " - " + esc(i.m.media_name) : ""}${i.m.note ? `<div class="sub">${esc(i.m.note)}</div>` : ""}</div>` : `<div>Installed - ${esc(i.m.name)}</div>`).join("")}
      ${MD.thumbsHtml(h.photos)}</div>`).join("") : `<div class="sub">No history yet. Log a change and add a photo of the basket to start one.</div>`}</div>`;
  C.hydratePhotos();
  const q = (sel) => s.root.querySelector(sel);
  q("[data-x]").onclick = s.close;
  s.root.querySelectorAll("[data-media]").forEach((b) => (b.onclick = () => { s.close(); editMedia(b.dataset.media); }));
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
  const pos = lvls.map((lv) => ({ lv, action: lv === level ? "replaced" : "none", name: "", type: "", note: "", files: [] }));
  const s = C.sheet("");
  const card = (p) => `<div class="svc ${p.action !== "none" ? "on" : ""}" data-lv="${p.lv}"><div class="svch"><span class="bdg">${p.lv === 0 ? "S" : p.lv}</span><div style="flex:1;min-width:0"><b>${esc(posTitle(p.lv))}</b><div class="sub">${esc(mediaAt(e, p.lv).map((m) => m.name).join(", ") || "Empty")}</div></div>
    <select class="select act" aria-label="What was done">${ACTIONS.map(([v, l]) => `<option value="${v}" ${p.action === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="svcb" ${p.action === "none" ? "hidden" : ""}>
      <div class="grid2 newmedia" ${["replaced", "added"].includes(p.action) ? "" : "hidden"}><input class="input nm" placeholder="New media name" value="${esc(p.name)}"><select class="select nt"><option value="">Type</option>${MEDIA_TYPES.map((t) => `<option ${p.type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <input class="input note" placeholder="Note (optional)" value="${esc(p.note)}"><button class="btn ghost sm ph">${p.files.length ? p.files.length + " photo" + (p.files.length === 1 ? "" : "s") : "Add photos of this basket"}</button></div></div>`;
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">Log a media change</h2></div><div class="body">
    <p class="lead" style="margin-bottom:8px">${esc(e.name)}. Set what you did to each part, and add a photo of each basket after the change.</p>
    <div class="field"><label>Date</label><input class="input" id="sv-date" type="date" max="${today()}" value="${esc(day || today())}"></div>
    <div id="svc-list">${pos.map(card).join("")}</div></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="sv-save">Save</button></div>`;
  const R = s.root;
  R.querySelector("[data-x]").onclick = s.close; R.querySelector("[data-x2]").onclick = s.close;
  R.querySelectorAll(".svc").forEach((el) => {
    const p = pos.find((x) => x.lv === +el.dataset.lv);
    const sync = () => { el.classList.toggle("on", p.action !== "none"); el.querySelector(".svcb").hidden = p.action === "none"; el.querySelector(".newmedia").hidden = !["replaced", "added"].includes(p.action); };
    el.querySelector(".act").onchange = (ev) => { p.action = ev.target.value; sync(); };
    el.querySelector(".nm").oninput = (ev) => (p.name = ev.target.value);
    el.querySelector(".nt").onchange = (ev) => (p.type = ev.target.value);
    el.querySelector(".note").oninput = (ev) => (p.note = ev.target.value);
    el.querySelector(".ph").onclick = async (ev) => { const f = await MD.pickFiles(); if (f.length) { p.files = f; if (p.action === "none") { p.action = "cleaned"; el.querySelector(".act").value = "cleaned"; sync(); } ev.target.textContent = f.length + " photo" + (f.length === 1 ? "" : "s"); } };
  });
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
      const changes = [];
      for (const p of act) {
        const act2 = p.action === "none" ? "cleaned" : p.action, here = mediaAt(e, p.lv), names = here.map((m) => m.name).join(", ");
        let mediaName = p.name.trim() || names;
        if (act2 === "replaced") {
          if (here.length === 1 && (p.name.trim() || p.type)) { const up = await db.updateMedia(here[0].id, { name: p.name.trim() || here[0].name, media_type: p.type || here[0].media_type, installed_on: date }); st().media = st().media.map((m) => (m.id === up.id ? up : m)); }
          else if (!here.length && (p.name.trim() || p.type)) { const nm = await db.addMedia({ equipment_id: e.id, level: p.lv, name: p.name.trim() || p.type, media_type: p.type || null, installed_on: date }); st().media.push(nm); }
          else for (const m of here) { const up = await db.updateMedia(m.id, { installed_on: date }); st().media = st().media.map((x) => (x.id === up.id ? up : x)); }
        } else if (act2 === "added") {
          if (!p.name.trim() && !p.type) throw new Error(`Name the media you added to ${posTitle(p.lv).toLowerCase()}`);
          const nm = await db.addMedia({ equipment_id: e.id, level: p.lv, name: p.name.trim() || p.type, media_type: p.type || null, installed_on: date }); st().media.push(nm); mediaName = nm.name;
        } else if (act2 === "removed") { for (const m of here) { await db.deleteMedia(m.id); } st().media = st().media.filter((m) => !(m.equipment_id === e.id && m.level === p.lv)); }
        changes.push({ equipment_id: e.id, level: p.lv, log_id: lid, changed_on: date, action: act2, media_name: mediaName || null, media_type: p.type || null, note: p.note.trim() || null });
      }
      st().mediaChanges.push(...(await db.addMediaChanges(changes)));
      for (const p of act) if (p.files.length) await MD.addAttachments({ tank_id: e.tank_id, day: date, log_id: lid, equipment_id: e.id, level: p.lv }, p.files);
      s.close(); C.render(); C.toast("Media change saved");
    } catch (er) { C.toast(er.message || "Could not save", true); ev.target.disabled = false; ev.target.textContent = "Save"; }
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
    <div class="field"><label>Notes</label><textarea class="textarea" id="m-notes">${esc(d.notes || "")}</textarea></div>
    ${m ? `<button class="btn danger" id="m-del">Remove this media</button>` : ""}</div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="m-save">Save</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close; s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#m-save").onclick = async (ev) => {
    const r = s.root, type = C.val(r, "m-type"), name = C.val(r, "m-name").trim() || type;
    if (!name) return C.toast("Pick a type or type a name", true);
    const days = parseInt(C.val(r, "m-days"), 10);
    const row = { equipment_id: e.id, level: parseInt(C.val(r, "m-level"), 10), name, media_type: type || null, installed_on: C.val(r, "m-inst") || null, replace_every_days: Number.isFinite(days) && days > 0 ? days : null, notes: C.val(r, "m-notes").trim() || null };
    ev.target.disabled = true;
    try {
      if (m) { const up = await db.updateMedia(m.id, row); st().media = st().media.map((x) => (x.id === m.id ? up : x)); }
      else st().media.push(await db.addMedia(row));
      s.close(); C.render(); C.toast("Saved");
    } catch (er) { C.toast(er.message || "Could not save", true); ev.target.disabled = false; }
  };
  const del = s.root.querySelector("#m-del");
  if (del) del.onclick = async () => {
    if (!confirm("Remove this media?")) return;
    try { await db.deleteMedia(m.id); st().media = st().media.filter((x) => x.id !== m.id); s.close(); C.render(); C.toast("Removed"); }
    catch (er) { C.toast(er.message || "Could not remove", true); }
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
