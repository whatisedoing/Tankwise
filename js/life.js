// Fish, plants and other livestock, plus equipment pages with filter media by level.
import { db } from "./db.js";
import * as U from "./units.js";
import * as T from "./tasks.js";
import * as DT from "./dt.js";
import * as Care from "./care.js";

let C = null;
export function init(ctx) { C = ctx; Care.init(ctx, (k, t, pre) => flowStock(k, t, pre)); }
const st = () => C.state;
const esc = (s) => C.esc(s);

export async function load() {
  const [livestock, media, photos] = await Promise.all([db.livestock(), db.media(), db.photos()]);
  st().livestock = livestock; st().media = media; st().photos = photos;
}

/* ---------------------------------------------------------------- photos */
const photosOf = (id) => (st().photos || []).filter((p) => p.livestock_id === id).sort((a, b) => (b.taken_on || "").localeCompare(a.taken_on || "") || new Date(b.created_at) - new Date(a.created_at));
const coverOf = (id) => { const ps = photosOf(id); return ps.find((p) => p.is_cover) || ps[0] || null; };
const thumb = (x) => { const c = coverOf(x.id); return c ? `<span class="thumb"><img data-path="${esc(c.path)}" alt=""></span>` : `<span class="qty">${x.quantity}</span>`; };

// Uploads each chosen file and saves a row for it. The first photo of an entry becomes its cover.
async function addPhotos(stockId, files, takenOn) {
  let n = 0;
  for (const f of files) {
    try {
      const path = await db.uploadPhoto(f, st().user.id, stockId);
      const first = !photosOf(stockId).length;
      const row = await db.addPhoto({ livestock_id: stockId, path, taken_on: takenOn || C.todayISO(), is_cover: first });
      st().photos.push(row); n++;
    } catch (e) { C.toast("A photo did not upload: " + (e.message || e), true); }
  }
  return n;
}

function openPhoto(id) {
  const p = st().photos.find((x) => x.id === id);
  if (!p) return;
  const x = st().livestock.find((y) => y.id === p.livestock_id);
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">Photo of ${esc(x?.name || "")}</h2></div><div class="body">
    <div class="bigphoto"><img data-path="${esc(p.path)}" alt=""></div>
    <div class="field"><label>Caption</label><input class="input" id="p-cap" placeholder="Optional" value="${esc(p.caption || "")}"></div>
    <div class="field"><label>Taken on</label><input class="input" id="p-date" type="date" max="${C.todayISO()}" value="${esc(p.taken_on || "")}"></div>
    <label class="check"><input type="checkbox" id="p-cover" ${p.is_cover ? "checked" : ""}> Use as the cover photo</label>
    <button class="btn danger" id="p-del" style="margin-top:14px">Delete this photo</button></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="p-save">Save</button></div>`;
  C.hydratePhotos();
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#p-save").onclick = async (ev) => {
    const r = s.root, cover = r.querySelector("#p-cover").checked;
    ev.target.disabled = true;
    try {
      const up = await db.updatePhoto(p.id, { caption: C.val(r, "p-cap").trim() || null, taken_on: C.val(r, "p-date") || p.taken_on, is_cover: cover });
      st().photos = st().photos.map((y) => (y.id === p.id ? up : y));
      if (cover) for (const o of st().photos.filter((y) => y.livestock_id === p.livestock_id && y.id !== p.id && y.is_cover)) { const u2 = await db.updatePhoto(o.id, { is_cover: false }); st().photos = st().photos.map((y) => (y.id === o.id ? u2 : y)); }
      s.close(); C.render(); C.toast("Saved");
    } catch (e) { C.toast(e.message || "Could not save", true); ev.target.disabled = false; }
  };
  s.root.querySelector("#p-del").onclick = async () => {
    if (!confirm("Delete this photo?")) return;
    try { await db.deletePhoto(p.id); db.removePhoto(p.path); st().photos = st().photos.filter((y) => y.id !== p.id); s.close(); C.render(); C.toast("Photo deleted"); }
    catch (e) { C.toast(e.message || "Could not delete", true); }
  };
}

function photoSection(x) {
  const ps = photosOf(x.id);
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Photos</span><button class="btn secondary sm" data-act="add-photos" data-id="${x.id}">Add photos</button></div>
  <input type="file" id="ph-in" accept="image/*" multiple class="hidden" data-id="${x.id}">
  ${ps.length ? `<div class="pgrid">${ps.map((p) => `<button class="ptile" data-act="open-photo" data-id="${p.id}" aria-label="${esc(p.caption || "Photo")}"><img data-path="${esc(p.path)}" alt="">${p.is_cover ? `<span class="pcov">Cover</span>` : ""}</button>`).join("")}</div><p class="hint" style="margin:8px 2px 0">Tap a photo to add a caption, change the date or pick the cover.</p>` : `<div class="card empty">No photos yet. Add a few to watch growth over time.</div>`}`;
}

export const KINDS = [["fish", "Fish", "Fish"], ["plant", "Plants", "Plant"], ["invert", "Shrimp and snails", "Invertebrate"], ["other", "Something else", "Other"]];
const TABS = [["fish", "Fish"], ["plants", "Plants"], ["other", "Other"]];
const tabOfKind = (k) => (k === "fish" ? "fish" : k === "plant" ? "plants" : "other");
const kindsOfTab = (t) => (t === "fish" ? ["fish"] : t === "plants" ? ["plant"] : ["invert", "other"]);
const kindName = (k) => (KINDS.find((x) => x[0] === k) || [0, 0, "Other"])[2];
const prettyDate = (s) => (s ? C.prettyDate(s) : "-");
const inTank = (s) => (s.added_on ? U.ageText(s.added_on).replace(/ old$/, "").replace(/^Set up today$/, "Today") : "-");
const stockIn = (tankId) => st().livestock.filter((x) => x.tank_id === tankId && x.is_active);
const total = (list) => list.reduce((n, x) => n + (x.quantity || 0), 0);
const tankName = (id) => st().tanks.find((t) => t.id === id)?.name || "-";

/* ------------------------------------------------------------ Life tab */
export function pageLife(tab = "fish") {
  const t = C.activeTank();
  if (!TABS.find((x) => x[0] === tab)) tab = "fish";
  const head = `<div class="pagehead"><div><h1>Fish and plants</h1><div class="sub">${t ? esc(t.name) : "No tank yet"}</div></div>${t ? `<button class="btn primary" data-act="new-stock" data-kind="${kindsOfTab(tab)[0]}">Add</button>` : ""}</div>
  <div class="pad"><div class="tabs">${TABS.map(([k, l]) => `<a href="#/life/${k}" class="${tab === k ? "on" : ""}">${l}</a>`).join("")}</div><a class="item" href="#/guide" style="margin-bottom:12px"><div>Species guide<div class="sub">Care notes for common fish, shrimp and plants</div></div><span class="end">&rsaquo;</span></a>`;
  if (!t) return head + `<div class="card empty">Add a tank first.</div></div>`;
  const list = stockIn(t.id).filter((x) => kindsOfTab(tab).includes(x.kind));
  if (!list.length) return head + `<div class="card empty">Nothing here yet. Tap Add to log ${tab === "fish" ? "your first fish" : tab === "plants" ? "a plant" : "shrimp, snails or anything else"}.</div></div>`;
  return head + `<p class="hint" style="margin:0 2px 8px">${total(list)} in total across ${list.length} ${list.length === 1 ? "species" : "species"}</p><div class="list">${list.map(stockRow).join("")}</div></div>`;
}

function stockRow(x) {
  const flag = x.health_issues && x.health_issues.trim() ? ` <span class="stchip st-high">Health note</span>` : "";
  return `<a class="item" href="#/stock/${x.id}">${thumb(x)}<div>${esc(x.name)}${flag}<div class="sub">${x.quantity} - ${esc(x.species || kindName(x.kind))} - in tank ${esc(inTank(x))}</div></div><span class="end">&rsaquo;</span></a>`;
}

export function pageStock(id) {
  const x = st().livestock.find((y) => y.id === id);
  if (!x) return `<a class="back" href="#/life">&larr; Fish and plants</a><div class="pad"><div class="card empty" style="margin-top:12px">That entry was not found.</div></div>`;
  const mates = st().livestock.filter((y) => y.tank_id === x.tank_id && y.id !== x.id && y.is_active);
  const stat = (k, v) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const block = (title, text) => (text && text.trim() ? `<div class="section-title">${title}</div><div class="card" style="white-space:pre-wrap">${esc(text)}</div>` : "");
  return `<a class="back" href="#/life/${tabOfKind(x.kind)}">&larr; Fish and plants</a>
  <div class="pagehead"><div><h1>${esc(x.name)}</h1><div class="sub">${esc(x.species || kindName(x.kind))}</div></div><button class="btn secondary" data-act="edit-stock" data-id="${x.id}">Edit</button></div>
  <div class="pad">${coverOf(x.id) ? `<div class="card" style="padding:0;overflow:hidden;margin-top:10px"><div class="detail-photo"><img data-path="${esc(coverOf(x.id).path)}" alt=""></div></div>` : ""}<div class="card" style="margin-top:10px"><div class="stats">${stat("Quantity", x.quantity)}${stat("In tank for", esc(inTank(x)))}${stat("Added", esc(prettyDate(x.added_on)))}${stat("Age", esc(x.age_note || "-"))}</div></div>
  ${block("Behaviour", x.behaviour)}${block("Health issues", x.health_issues)}${block("Notes", x.notes)}
  ${Care.careCard(x)}
  ${photoSection(x)}
  <div class="section-title">Lives in</div><div class="list"><a class="item" href="#/tanks/${x.tank_id}"><span class="dot"></span><div>${esc(tankName(x.tank_id))}<div class="sub">Tank</div></div><span class="end">&rsaquo;</span></a></div>
  ${mates.length ? `<div class="section-title">Tank mates</div><div class="list">${mates.map(stockRow).join("")}</div>` : ""}
  <div class="section-title">Danger zone</div><button class="btn danger" data-act="delete-stock" data-id="${x.id}">Delete this entry</button></div>`;
}

// Fish and plants, shown on a tank's page.
export function tankSection(t) {
  const list = stockIn(t.id);
  const grp = (label, ks) => { const g = list.filter((x) => ks.includes(x.kind)); return g.length ? `<div class="sub" style="margin:12px 2px 6px">${label} - ${total(g)}</div><div class="list">${g.map(stockRow).join("")}</div>` : ""; };
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Fish and plants</span><button class="btn secondary sm" data-act="new-stock" data-tank="${t.id}">Add</button></div>
  ${list.length ? grp("Fish", ["fish"]) + grp("Plants", ["plant"]) + grp("Other", ["invert", "other"]) : `<div class="card empty">No fish or plants logged for this tank yet.</div>`}`;
}

/* ------------------------------------------------------------ add / edit */
const fieldsHtml = (d) => `<div class="field"><label>Common name</label><input class="input" id="l-name" placeholder="Cherry shrimp" value="${esc(d.name)}"></div>
  <div class="field"><label>Species (optional)</label><input class="input" id="l-species" placeholder="Neocaridina davidi" value="${esc(d.species)}"></div>
  <div class="grid2"><div class="field"><label>Quantity</label><input class="input" id="l-qty" type="number" inputmode="numeric" min="0" value="${esc(d.quantity)}"></div>
  <div class="field"><label>Added on</label><input class="input" id="l-added" type="date" max="${C.todayISO()}" value="${esc(d.added_on)}"></div></div>`;
const detailHtml = (d) => `<div class="field"><label>Age</label><input class="input" id="l-age" placeholder="Juvenile, about 6 months" value="${esc(d.age_note)}"></div>
  <div class="field"><label>Behaviour</label><textarea class="textarea" id="l-beh" placeholder="Shy, schools, nips fins...">${esc(d.behaviour)}</textarea></div>
  <div class="field"><label>Health issues</label><textarea class="textarea" id="l-health" placeholder="Anything to watch">${esc(d.health_issues)}</textarea></div>
  <div class="field"><label>Notes</label><textarea class="textarea" id="l-notes">${esc(d.notes)}</textarea></div>`;
const readStock = (r, d) => {
  const set = (key, id) => { if (r.querySelector("#" + id)) d[key] = C.val(r, id); };
  set("name", "l-name"); set("species", "l-species"); set("quantity", "l-qty"); set("added_on", "l-added");
  set("age_note", "l-age"); set("behaviour", "l-beh"); set("health_issues", "l-health"); set("notes", "l-notes");
};
const stockRow2 = (d) => ({ tank_id: d.tank_id, kind: d.kind, name: d.name.trim(), species: d.species.trim() || null, quantity: Math.max(0, parseInt(d.quantity, 10) || 0), added_on: d.added_on || null, age_note: d.age_note.trim() || null, behaviour: d.behaviour.trim() || null, health_issues: d.health_issues.trim() || null, notes: d.notes.trim() || null });
const blankStock = (tankId, kind) => ({ tank_id: tankId, kind, name: "", species: "", quantity: 1, added_on: C.todayISO(), age_note: "", behaviour: "", health_issues: "", notes: "" });

export function flowStock(kind, tankId, pre) {
  if (!st().tanks.length) { C.toast("Add a tank first", true); return; }
  const d = blankStock(tankId || C.activeTank()?.id || st().tanks[0].id, kind || "fish");
  if (pre) Object.assign(d, pre);
  const steps = [
    { html: (x) => `<h2>What are you adding?</h2><p class="lead">Pick the closest match.</p>${C.choiceHtml(KINDS.map(([v, l]) => [v, l]), x.kind)}`,
      bind: (r, x, c) => C.bindChoices(r, (v) => { x.kind = v; setTimeout(c.next, 160); }) },
    { html: (x) => `<h2>Which one?</h2><p class="lead">Start typing to pick from the species guide, or enter your own.</p>${fieldsHtml(x)}<datalist id="spl">${Care.optionsFor(x.kind)}</datalist>
      ${st().tanks.length > 1 ? `<div class="field"><label>Tank</label><select class="select" id="l-tank">${st().tanks.map((t) => `<option value="${t.id}" ${t.id === x.tank_id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></div>` : ""}`,
      bind: (r, x) => { const n = r.querySelector("#l-name"); n.setAttribute("list", "spl"); n.addEventListener("change", () => { const sp = Care.findByName(n.value); if (!sp) return; const spc = r.querySelector("#l-species"); if (spc && !spc.value) spc.value = sp.sci; x.kind = sp.kind; }); },
      collect: (r, x) => { readStock(r, x); if (r.querySelector("#l-tank")) x.tank_id = C.val(r, "l-tank"); }, validate: (x) => (x.name.trim() ? null : "Give it a name") },
    { html: (x) => `<h2>A few details</h2><p class="lead">All optional. You can edit any of this later.</p>${detailHtml(x)}`, collect: readStock },
    { html: (x) => `<h2>Add a photo?</h2><p class="lead">Optional. You can add more later from its page.</p>
      <div class="photobox" id="pb">${x.photoFiles?.length ? `<img src="${URL.createObjectURL(x.photoFiles[0])}" alt="">${x.photoFiles.length > 1 ? `<span class="pcov">+${x.photoFiles.length - 1} more</span>` : ""}` : "<span>Tap to add photos</span>"}</div><input type="file" id="f-photo" accept="image/*" multiple class="hidden">`,
      bind: (r, x, c) => { const inp = r.querySelector("#f-photo"); r.querySelector("#pb").onclick = () => inp.click(); inp.onchange = () => { if (inp.files.length) { x.photoFiles = [...inp.files]; c.redraw(); } }; } },
    { nextLabel: "Save", html: (x) => `<h2>Looks good?</h2><div class="review"><div class="r"><span>Name</span><span>${esc(x.name)}</span></div><div class="r"><span>Type</span><span>${esc(kindName(x.kind))}</span></div><div class="r"><span>Quantity</span><span>${esc(x.quantity)}</span></div><div class="r"><span>Tank</span><span>${esc(tankName(x.tank_id))}</span></div><div class="r"><span>Added</span><span>${esc(prettyDate(x.added_on))}</span></div><div class="r"><span>Photos</span><span>${x.photoFiles?.length || "None"}</span></div></div>` },
  ];
  if (pre) steps.shift();
  C.runFlow({
    steps, data: d,
    save: async (x) => { const row = await db.addLivestock(stockRow2(x)); st().livestock.push(row); if (x.photoFiles?.length) await addPhotos(row.id, x.photoFiles, x.added_on); C.render(); return row; },
    done: (root, row, close) => C.doneScreen(root, `${esc(row.name)} added`, `Logged in ${esc(tankName(row.tank_id))}.`, [
      { label: "Add another", fn: () => { close(); flowStock(row.kind, row.tank_id); } },
      { label: "View", cls: "ghost", fn: () => { close(); location.hash = "#/stock/" + row.id; } },
      { label: "Done", cls: "ghost", fn: close }]),
  });
}

function editStock(id) {
  const x = st().livestock.find((y) => y.id === id);
  if (!x) return;
  const d = { ...x, quantity: x.quantity, added_on: x.added_on || "", species: x.species || "", age_note: x.age_note || "", behaviour: x.behaviour || "", health_issues: x.health_issues || "", notes: x.notes || "" };
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">Edit ${esc(x.name)}</h2></div><div class="body">
    <div class="field"><label>Type</label><select class="select" id="l-kind">${KINDS.map(([v, l]) => `<option value="${v}" ${x.kind === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    ${fieldsHtml(d)}${st().tanks.length > 1 ? `<div class="field"><label>Tank</label><select class="select" id="l-tank">${st().tanks.map((t) => `<option value="${t.id}" ${t.id === x.tank_id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></div>` : ""}${detailHtml(d)}</div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="l-save">Save changes</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#l-save").onclick = async (ev) => {
    const r = s.root; readStock(r, d); d.kind = C.val(r, "l-kind"); if (r.querySelector("#l-tank")) d.tank_id = C.val(r, "l-tank");
    if (!d.name.trim()) return C.toast("Give it a name", true);
    ev.target.disabled = true;
    try { const up = await db.updateLivestock(x.id, stockRow2(d)); st().livestock = st().livestock.map((y) => (y.id === x.id ? up : y)); s.close(); C.render(); C.toast("Saved"); }
    catch (e) { C.toast(e.message || "Could not save", true); ev.target.disabled = false; }
  };
}

async function deleteStock(id) {
  const x = st().livestock.find((y) => y.id === id);
  if (!x || !confirm(`Delete "${x.name}"?`)) return;
  const paths = photosOf(id).map((p) => p.path);
  try { await db.deleteLivestock(id); paths.forEach((p) => db.removePhoto(p)); st().photos = st().photos.filter((p) => p.livestock_id !== id); st().livestock = st().livestock.filter((y) => y.id !== id); location.hash = "#/life/" + tabOfKind(x.kind); C.render(); C.toast("Deleted"); }
  catch (e) { C.toast(e.message || "Could not delete", true); }
}

/* ------------------------------------------------------------ equipment page */
const MEDIA_TYPES = ["Coarse sponge", "Fine sponge", "Ceramic rings", "Bio balls", "Lava rock", "Activated carbon", "Purigen", "Filter floss", "Zeolite", "Phosphate remover", "Other"];

function mediaStatus(m) {
  if (!m.installed_on || !m.replace_every_days) return "";
  const due = new Date(m.installed_on + "T00:00:00"); due.setDate(due.getDate() + m.replace_every_days);
  const days = Math.round((due - new Date(C.todayISO() + "T00:00:00")) / T.DAY);
  return days < 0 ? `<span class="stchip st-high">Replace - ${-days}d overdue</span>` : days <= 7 ? `<span class="stchip st-low">Replace in ${days}d</span>` : `<span class="sub">Replace in ${days} days</span>`;
}

export function pageEquip(id) {
  const e = st().equipment.find((x) => x.id === id);
  if (!e) return `<a class="back" href="#/tanks">&larr; Tanks</a><div class="pad"><div class="card empty" style="margin-top:12px">That equipment was not found.</div></div>`;
  const tk = st().tanks.find((t) => t.id === e.tank_id);
  const stat = (k, v) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const tasks = st().tasks.filter((x) => x.equipment_id === e.id);
  let filter = "";
  if (e.kind === "filter") {
    const n = e.trays || 3;
    const mine = st().media.filter((m) => m.equipment_id === e.id);
    filter = `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Filter media</span><span style="display:flex;gap:8px;align-items:center"><button class="iconbtn sm" data-act="tray-rm" data-id="${e.id}" aria-label="Remove a level">&minus;</button><span class="sub">${n} level${n === 1 ? "" : "s"}</span><button class="iconbtn sm" data-act="tray-add" data-id="${e.id}" aria-label="Add a level">+</button></span></div>
    <p class="hint" style="margin:0 2px 10px">Level 1 is the first stage the water reaches.</p>` +
      Array.from({ length: n }, (_, i) => i + 1).map((lv) => {
        const ms = mine.filter((m) => m.level === lv);
        return `<div class="card level"><div class="lvhead"><b>Level ${lv}</b><button class="btn secondary sm" data-act="new-media" data-id="${e.id}" data-level="${lv}">Add media</button></div>
          ${ms.length ? ms.map((m) => `<button class="mrow" data-act="edit-media" data-id="${m.id}"><span>${esc(m.name)}<small>${esc(m.media_type || "")}${m.installed_on ? " - installed " + esc(prettyDate(m.installed_on)) : ""}</small></span>${mediaStatus(m)}</button>`).join("") : `<div class="sub">Nothing here yet.</div>`}</div>`;
      }).join("") +
      (mine.some((m) => m.level > n) ? `<p class="hint warn">Some media sits above level ${n}. Add levels to see it.</p>` : "");
  }
  return `<a class="back" href="#/tanks/${e.tank_id}">&larr; ${esc(tk?.name || "Tank")}</a>
  <div class="pagehead"><div><h1>${esc(e.name)}</h1><div class="sub">${esc(C.kindLabel(e.kind))}</div></div><button class="btn secondary" data-act="edit-equip" data-id="${e.id}">Edit</button></div>
  <div class="pad"><div class="card" style="margin-top:10px"><div class="stats">${stat("Brand", esc(e.brand || "-"))}${stat("Model", esc(e.model || "-"))}${stat("Installed", esc(prettyDate(e.installed_on)))}</div>${e.notes ? `<p style="margin-top:12px;color:var(--muted);white-space:pre-wrap">${esc(e.notes)}</p>` : ""}</div>
  ${filter}
  <div class="section-title">Belongs to</div><div class="list"><a class="item" href="#/tanks/${e.tank_id}"><span class="dot"></span><div>${esc(tk?.name || "-")}<div class="sub">Tank</div></div><span class="end">&rsaquo;</span></a></div>
  <div class="section-title">Related tasks</div>${tasks.length ? `<div class="list">${tasks.map((x) => `<a class="item" href="#/tasks/${x.id}"><span class="dot" style="background:${T.CATS[x.category]?.color}"></span><div>${esc(x.name)}</div><span class="end">&rsaquo;</span></a>`).join("")}</div>` : `<div class="card empty">No tasks linked to this yet. Pick it as Related equipment when you create a task.</div>`}</div>`;
}

function editMedia(id, equipId, level) {
  const m = id ? st().media.find((x) => x.id === id) : null;
  const e = st().equipment.find((x) => x.id === (m ? m.equipment_id : equipId));
  if (!e) return;
  const n = Math.max(e.trays || 3, m ? m.level : level || 1);
  const d = m ? { ...m } : { level: level || 1, name: "", media_type: "", installed_on: C.todayISO(), replace_every_days: "", notes: "" };
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">${m ? "Edit media" : "Add filter media"}</h2></div><div class="body">
    <div class="grid2"><div class="field"><label>Level</label><select class="select" id="m-level">${Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${d.level === i + 1 ? "selected" : ""}>Level ${i + 1}</option>`).join("")}</select></div>
    <div class="field"><label>Type</label><select class="select" id="m-type"><option value="">Choose</option>${MEDIA_TYPES.map((t) => `<option ${d.media_type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
    <div class="field"><label>Name (brand or detail)</label><input class="input" id="m-name" placeholder="Eheim Substrat Pro" value="${esc(d.name)}"></div>
    <div class="grid2"><div class="field"><label>Installed on</label><input class="input" id="m-inst" type="date" max="${C.todayISO()}" value="${esc(d.installed_on || "")}"></div>
    <div class="field"><label>Replace every (days)</label><input class="input" id="m-days" type="number" inputmode="numeric" min="1" placeholder="Optional" value="${esc(d.replace_every_days ?? "")}"></div></div>
    <div class="field"><label>Notes</label><textarea class="textarea" id="m-notes">${esc(d.notes || "")}</textarea></div>
    ${m ? `<button class="btn danger" id="m-del">Remove this media</button>` : ""}</div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="m-save">Save</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#m-save").onclick = async (ev) => {
    const r = s.root;
    const type = C.val(r, "m-type"), name = C.val(r, "m-name").trim() || type;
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
  const n = Math.max(1, Math.min(12, (e.trays || 3) + delta));
  if (delta < 0 && st().media.some((m) => m.equipment_id === id && m.level > n) && !confirm("Media on the top level stays saved but hidden until you add the level back. Continue?")) return;
  try { const up = await db.updateEquipment(id, { trays: n }); st().equipment = st().equipment.map((x) => (x.id === id ? up : x)); C.render(); }
  catch (er) { C.toast(er.message || "Could not update", true); }
}

export async function onAct(act, a) {
  if (act === "new-stock") return flowStock(a.dataset.kind, a.dataset.tank), true;
  if (act === "edit-stock") return editStock(a.dataset.id), true;
  if (act === "delete-stock") return deleteStock(a.dataset.id), true;
  if (act === "add-photos") return document.getElementById("ph-in")?.click(), true;
  if (act === "open-photo") return openPhoto(a.dataset.id), true;
  if (act === "new-media") return editMedia(null, a.dataset.id, parseInt(a.dataset.level, 10)), true;
  if (act === "edit-media") return editMedia(a.dataset.id), true;
  if (act === "tray-add") return setTrays(a.dataset.id, 1), true;
  if (act === "tray-rm") return setTrays(a.dataset.id, -1), true;
  return false;
}

// Picking files on a detail page (the input has no data-act, so listen for the change itself).
document.addEventListener("change", async (ev) => {
  const inp = ev.target;
  if (inp.id !== "ph-in" || !inp.files.length || !C) return;
  const id = inp.dataset.id, files = [...inp.files];
  inp.value = "";
  C.toast(`Uploading ${files.length} photo${files.length === 1 ? "" : "s"}...`);
  const n = await addPhotos(id, files, C.todayISO());
  C.render();
  if (n) C.toast(`${n} photo${n === 1 ? "" : "s"} added`);
});
