// Species guide pages and the care card that checks a logged animal or plant against its tank.
import * as U from "./units.js";
import * as T from "./tasks.js";
import { sb, db } from "./db.js";
import { SPECIES, byId, match, search, setEdits, baseOf, hasData, linksFor } from "./species.js";

let C = null, addFn = null;
export function init(ctx, addStock) { C = ctx; addFn = addStock; }
export async function load() { try { setEdits(await db.speciesEdits()); } catch (e) { /* the guide still works from the built-in data */ } }
const st = () => C.state;
const esc = (s) => C.esc(s);
const u = () => st().settings.units;
const GAL = 3.785411784;
const KIND_LABEL = { fish: "Fish", invert: "Shrimp and snails", plant: "Plants" };

// Latest reading of a parameter for a tank, from saved water tests.
export function latestReading(tankId, re) {
  const tests = st().tests.filter((t) => t.tank_id === tankId).sort((a, b) => new Date(b.tested_at) - new Date(a.tested_at) || new Date(b.created_at || 0) - new Date(a.created_at || 0));
  for (const t of tests) {
    const v = st().testValues.find((x) => x.test_id === t.id && re.test(x.param_name || ""));
    if (v) return { value: +v.value, unit: v.unit || "", at: t.tested_at };
  }
  return null;
}
const toDgh = (r) => (!r ? null : /ppm|mg/i.test(r.unit) ? r.value / 17.86 : r.value);

const range = (r, d = 1) => `${+r[0].toFixed(d)} - ${+r[1].toFixed(d)}`;
const tempRange = (r) => `${U.tempToDisplay(r[0], u())} - ${U.tempToDisplay(r[1], u())}${U.tempLabel(u())}`;
const ghRange = (r) => `${r[0]} - ${r[1]} dGH`;

// ok | warn | info for one check row
function checks(sp, tank, item) {
  const rows = [];
  if (sp.kind !== "plant" && sp.minGal) {
    const need = sp.minGal * GAL;
    const mine = tank?.volume_l;
    rows.push({ label: "Tank size", yours: mine ? U.fmtVol(mine, u()) : "Not set", pref: `${U.volToDisplay(need, u())} ${U.volLabel(u())} or more`, s: !mine ? "info" : mine >= need ? "ok" : "warn", tip: mine && mine < need ? "Smaller than usually recommended." : "" });
  }
  if (!hasData(sp)) return rows;
  if (tank?.target_temp_c != null) {
    const t = tank.target_temp_c, off = t < sp.t[0] ? sp.t[0] - t : t > sp.t[1] ? t - sp.t[1] : 0;
    rows.push({ label: "Temperature", yours: U.fmtTemp(t, u()) + " target", pref: tempRange(sp.t), s: off === 0 ? "ok" : "warn", tip: off ? "Outside the usual comfort range." : "" });
  } else rows.push({ label: "Temperature", yours: "No target set", pref: tempRange(sp.t), s: "info", tip: "" });
  const ph = tank ? latestReading(tank.id, /^ph$/i) : null;
  rows.push({ label: "pH", yours: ph ? `${ph.value} (latest test)` : "No pH test yet", pref: range(sp.ph), s: !ph ? "info" : ph.value >= sp.ph[0] - 0.2 && ph.value <= sp.ph[1] + 0.2 ? "ok" : "warn", tip: "" });
  const gh = tank ? toDgh(latestReading(tank.id, /^gh$/i)) : null;
  rows.push({ label: "Hardness (GH)", yours: gh == null ? "No GH test yet" : `${gh.toFixed(1)} dGH (latest test)`, pref: ghRange(sp.gh), s: gh == null ? "info" : gh >= sp.gh[0] - 1 && gh <= sp.gh[1] + 1 ? "ok" : "warn", tip: "" });
  if (sp.group && sp.group > 1 && item) {
    rows.push({ label: "Group size", yours: String(item.quantity), pref: `${sp.group} or more`, s: item.quantity >= sp.group ? "ok" : "warn", tip: item.quantity < sp.group ? "Does best in a group." : "" });
  }
  return rows;
}

const chip = (s) => `<span class="stchip ${s === "ok" ? "st-ok" : s === "warn" ? "st-high" : "st-info"}">${s === "ok" ? "Good" : s === "warn" ? "Check" : "No data"}</span>`;
const checkRows = (rows) => `<div class="list">${rows.map((r) => `<div class="item crow"><div style="flex:1;min-width:0">${esc(r.label)}<div class="sub">Yours: ${esc(r.yours)}</div><div class="sub">Prefers: ${esc(r.pref)}${r.tip ? " - " + esc(r.tip) : ""}</div></div>${chip(r.s)}</div>`).join("")}</div>`;

function facts(sp) {
  const f = (k, v) => `<div class="stat"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`;
  const dash = (v) => (v == null || v === "" ? "Not set" : v);
  if (sp.kind === "plant") return `<div class="stats">${f("Light", dash(sp.light))}${f("CO2", dash(sp.co2))}${f("Growth", dash(sp.grow))}${f("Placement", dash(sp.place))}</div>`;
  return `<div class="stats">${f("Adult size", sp.sizeIn ? `${U.lenToDisplay(sp.sizeIn * 2.54, u())} ${U.lenLabel(u())}` : "Not set")}${f("Temperament", dash(sp.temper))}${f("Swims in", dash(sp.level))}${f("Keep in", sp.group == null ? "Not set" : sp.group > 1 ? `Groups of ${sp.group}+` : "Singly or pairs")}</div>${sp.diet ? `<p class="hint" style="margin:10px 2px 0">Eats: ${esc(sp.diet)}</p>` : ""}`;
}

// Shown on a fish or plant page. item is the logged livestock row.
export function careCard(item) {
  const sp = match(item);
  const tank = st().tanks.find((t) => t.id === item.tank_id);
  const ask = `<button class="btn secondary" data-act="ask-advice" data-kind="stock" data-id="${item.id}" style="margin-top:12px">Ask for advice</button>`;
  if (!sp) return `<div class="section-title">Care guide</div><div class="card empty">No guide entry matches this name yet. You can still ask for advice, or browse the <a href="#/guide">species guide</a>.${ask}</div>`;
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Care guide</span><a class="btn secondary sm" href="#/guide/${sp.id}">Full entry</a></div>
  <div class="card"><div class="sub" style="margin-bottom:10px">Matched to <b>${esc(sp.name)}</b> <i>${esc(sp.sci)}</i></div>${facts(sp)}</div>
  ${hasData(sp) || sp.minGal ? `<div class="section-title">How your tank compares</div>${checkRows(checks(sp, tank, item))}` : `<div class="card empty" style="margin-top:10px">No care figures for this one yet. Open the full entry to add them, or use its source links.</div>`}
  ${sp.notes ? `<div class="card" style="margin-top:10px">${esc(sp.notes)}</div>` : ""}${ask}`;
}

const badge = (sp) => sp.checked ? `<span class="stchip st-ok">Source-checked</span>` : `<span class="stchip st-info">${hasData(sp) ? "Unchecked" : "Name only"}</span>`;
const linksHtml = (sp) => `<div class="list">${linksFor(sp).map((l) => `<a class="item" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><div>${esc(l.label)}<div class="sub">${l.type === "direct" ? "Opens the page" : l.type === "yours" ? "Your link" : "Web search limited to that site"}</div></div><span class="end">Open</span></a>`).join("")}</div>`;
function sourceBlock(sp) {
  const how = sp.checked
    ? `Care figures from ${esc(sp.checked)} (read ${esc(sp.checkedOn)}).${sp.srcNote ? " " + esc(sp.srcNote) : ""}`
    : hasData(sp) ? "These figures are general hobby knowledge written by Claude and have not been checked against a source yet. Use the links to verify them." : "Only the name came from your lists. No care figures are filled in yet.";
  return `<div class="section-title">Sources</div><div class="card"><div style="margin-bottom:6px">${badge(sp)}${sp.edited ? ` <span class="stchip st-info">Edited by you</span>` : ""}</div><div class="sub">${how}</div>${sp.notes && sp.checked ? `<div class="sub" style="margin-top:6px">The notes above are general advice, not from the source.</div>` : ""}</div>${linksHtml(sp)}
  <p class="hint" style="margin:8px 2px 0">Aquarium Co-op and Seriously Fish links marked as a search open a web search on that site, since I could not confirm a direct page.</p>`;
}

/* ----------------------------------------------------------- guide pages */
const TABS = [["all", "All"], ["fish", "Fish"], ["invert", "Shrimp and snails"], ["plant", "Plants"]];

let gTab = "all", gOnly = false, gQ = "", gShown = 60;
export function pageGuide(id) {
  if (id && byId(id)) return guideEntry(byId(id));
  if (TABS.find((t) => t[0] === id)) { gTab = id; gShown = 60; }
  const checked = SPECIES.filter((s) => s.checked).length;
  return `<a class="back" href="#/life">&larr; Fish and plants</a>
  <div class="pagehead"><div><h1>Species guide</h1><div class="sub">${SPECIES.length} entries - ${checked} source-checked</div></div></div>
  <div class="pad"><div class="tabs gtabs">${TABS.map(([k, l]) => `<a href="#/guide/${k}" class="${gTab === k ? "on" : ""}">${l}</a>`).join("")}</div>
  <div class="field"><input class="input" id="g-search" type="search" placeholder="Search by name" autocomplete="off" value="${esc(gQ)}"></div>
  <label class="check" style="display:flex;gap:8px;align-items:center;margin:0 2px 10px"><input type="checkbox" id="g-only" ${gOnly ? "checked" : ""}> Source-checked only</label>
  <div class="list" id="g-list">${guideRows()}</div>
  <div class="row-btns" style="margin-top:12px"><button class="btn secondary" data-act="guide-new">Add your own entry</button></div>
  <p class="hint" style="margin-top:12px">Every entry shows where its figures came from. Entries marked Name only came from your lists and have no care figures yet. You can edit any entry.</p></div>`;
}
function guideRows() {
  const q = gQ.trim().toLowerCase();
  const all = search(q, gTab === "all" ? null : [gTab]).filter((s) => !gOnly || s.checked);
  const rows = all.slice(0, gShown).map((s) => `<a class="item" href="#/guide/${s.id}"><div>${esc(s.name)}${s.edited ? " *" : ""}<div class="sub"><i>${esc(s.sci || "No scientific name listed")}</i></div></div><span class="end">${s.checked ? "Checked" : hasData(s) ? "Unchecked" : "Name only"}</span></a>`).join("");
  const more = all.length > gShown ? `<button class="btn secondary" data-act="guide-more" style="width:100%;margin-top:8px">Show more (${all.length - gShown} left)</button>` : "";
  return (rows || `<div class="card empty">Nothing matches.</div>`) + more;
}

function guideEntry(sp) {
  const tank = C.activeTank();
  const rows = checks(sp, tank, null).filter((r) => r.label !== "Group size");
  const ph = sp.ph, nd = (v) => (v == null ? "Not set" : v);
  const have = st().livestock.find((x) => x.is_active && x.tank_id === tank?.id && match(x)?.id === sp.id);
  return `<a class="back" href="#/guide/${sp.kind === "plant" ? "plant" : sp.kind}">&larr; Species guide</a>
  <div class="pagehead"><div><h1>${esc(sp.name)}</h1><div class="sub"><i>${esc(sp.sci || "No scientific name listed")}</i> - ${esc(KIND_LABEL[sp.kind])}</div>${sp.aka?.length ? `<div class="sub">Also listed as: ${esc(sp.aka.join(", "))}</div>` : ""}</div></div>
  <div class="pad"><div class="card" style="margin-top:10px">${facts(sp)}</div>
  ${sp.notes ? `<div class="card" style="margin-top:10px">${esc(sp.notes)}</div>` : ""}
  <div class="section-title">Water it prefers</div><div class="card"><div class="stats"><div class="stat"><div class="k">Temperature</div><div class="v">${sp.t ? esc(tempRange(sp.t)) : "Not set"}</div></div><div class="stat"><div class="k">pH</div><div class="v">${ph ? esc(range(ph)) : "Not set"}</div></div><div class="stat"><div class="k">Hardness</div><div class="v">${sp.gh ? esc(ghRange(sp.gh)) : "Not set"}</div></div>${sp.minGal ? `<div class="stat"><div class="k">Min tank</div><div class="v">${U.volToDisplay(sp.minGal * GAL, u())} ${U.volLabel(u())}</div></div>` : ""}</div></div>
  ${sourceBlock(sp)}
  ${tank && hasData(sp) ? `<div class="section-title">Would it suit ${esc(tank.name)}?</div>${checkRows(rows)}` : ""}
  <div class="row-btns" style="margin-top:16px">${have ? `<a class="btn secondary" href="#/stock/${have.id}">Already in this tank</a>` : `<button class="btn primary" data-act="guide-add" data-id="${sp.id}">Add to my tank</button>`}<button class="btn ghost" data-act="ask-advice" data-kind="species" data-id="${sp.id}">Ask for advice</button></div>
  <div class="row-btns" style="margin-top:10px"><button class="btn secondary" data-act="guide-edit" data-id="${sp.id}">Edit this entry</button>${sp.edited && !sp.custom ? `<button class="btn ghost" data-act="guide-reset" data-id="${sp.id}">Reset to original</button>` : ""}${sp.custom ? `<button class="btn ghost" data-act="guide-del" data-id="${sp.id}">Delete</button>` : ""}</div>
  </div>`;
}

export function afterRender() {
  const s = document.getElementById("g-search");
  if (!s) return;
  const redraw = () => { gShown = 60; document.getElementById("g-list").innerHTML = guideRows(); };
  s.oninput = () => { gQ = s.value; redraw(); };
  document.getElementById("g-only").onchange = (e) => { gOnly = e.target.checked; redraw(); };
}

/* ------------------------------------------------------------ AI advice */
function latestAll(tankId) {
  const out = {};
  const tests = st().tests.filter((t) => t.tank_id === tankId).sort((a, b) => new Date(a.tested_at) - new Date(b.tested_at));
  for (const t of tests) for (const v of st().testValues.filter((x) => x.test_id === t.id)) out[v.param_name] = { value: +v.value, unit: v.unit || "", tested: String(t.tested_at).slice(0, 10) };
  return out;
}
function tankContext(tank) {
  if (!tank) return null;
  const tasks = st().tasks.filter((t) => t.tank_id === tank.id), logs = st().logs.filter((l) => l.tank_id === tank.id);
  const h = T.healthFor(tasks, logs);
  return {
    name: tank.name, water_type: tank.water_type, volume_litres: tank.volume_l, target_temp_c: tank.target_temp_c, substrate: tank.substrate, setup_date: tank.setup_date,
    latest_water_tests: latestAll(tank.id),
    overdue_tasks: h.items.filter((x) => x.st.kind === "overdue").map((x) => x.task.name),
    health_score: h.overall,
    stock: st().livestock.filter((x) => x.tank_id === tank.id && x.is_active).map((x) => ({ name: x.name, species: x.species, kind: x.kind, quantity: x.quantity, behaviour: x.behaviour, health_issues: x.health_issues })),
  };
}
const spCtx = (sp) => sp && { name: sp.name, scientific: sp.sci, min_tank_gal: sp.minGal, temp_c: sp.t, ph: sp.ph, gh_dgh: sp.gh, group_size: sp.group, temperament: sp.temper, notes: sp.notes };

function askAdvice(kind, id) {
  let title = "Ask for advice", context = {}, line = "";
  if (kind === "tank") { const t = st().tanks.find((x) => x.id === id); title = "Advice for " + (t?.name || "this tank"); context = { tank: tankContext(t) }; line = "Optional: ask something specific, or leave blank for an overall check."; }
  else if (kind === "species") { const sp = byId(id); title = "Advice: " + (sp?.name || ""); context = { species_guide: spCtx(sp), tank: tankContext(C.activeTank()) }; line = "Optional: ask something specific, like what tank mates suit it."; }
  else { const x = st().livestock.find((y) => y.id === id); const sp = x && match(x); title = "Advice: " + (x?.name || ""); context = { animal_or_plant: x && { name: x.name, species: x.species, kind: x.kind, quantity: x.quantity, added_on: x.added_on, age: x.age_note, behaviour: x.behaviour, health_issues: x.health_issues, notes: x.notes }, species_guide: spCtx(sp), tank: tankContext(st().tanks.find((t) => t.id === x?.tank_id)) }; line = "Optional: describe what you are seeing, or ask something specific."; }
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">${esc(title)}</h2></div><div class="body">
    <p class="lead">${esc(line)}</p><div class="field"><textarea class="textarea" id="ad-q" maxlength="600" placeholder="Your question"></textarea></div>
    <div id="ad-out"></div></div><div class="foot"><button class="btn ghost" data-x2>Close</button><button class="btn primary" id="ad-go">Get advice</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close; s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#ad-go").onclick = async (ev) => {
    const out = s.root.querySelector("#ad-out"); ev.target.disabled = true; ev.target.textContent = "Thinking...";
    out.innerHTML = `<div class="card empty">Looking at your tank...</div>`;
    try {
      const { data, error } = await sb.functions.invoke("aq-advice", { body: { kind, context, question: s.root.querySelector("#ad-q").value } });
      let msg = data?.text;
      if (!msg) {
        let detail = data?.error;
        if (!detail && error?.context?.json) { try { detail = (await error.context.json())?.error; } catch (_) { /* ignore */ } }
        msg = detail === "not_configured" ? "Advice is not switched on yet. The Anthropic API key has not been added to the project." : detail === "upstream" ? "The AI service did not answer. Try again in a moment." : "Could not get advice. " + (error?.message || "");
        out.innerHTML = `<div class="card empty">${esc(msg)}</div>`;
      } else out.innerHTML = `<div class="card" style="white-space:pre-wrap">${esc(msg)}</div><p class="hint" style="margin:8px 2px 0">AI-generated from your logged data and general knowledge. Strip readings are approximate, so double-check anything important.</p>`;
    } catch (e) { out.innerHTML = `<div class="card empty">Could not get advice. ${esc(e.message || "")}</div>`; }
    ev.target.disabled = false; ev.target.textContent = "Ask again";
  };
}

export function onAct(act, a) {
  if (act === "ask-advice") { askAdvice(a.dataset.kind, a.dataset.id); return true; }
  if (act === "guide-more") { gShown += 60; document.getElementById("g-list").innerHTML = guideRows(); return true; }
  if (act === "guide-new") { editEntry(null); return true; }
  if (act === "guide-edit") { editEntry(byId(a.dataset.id)); return true; }
  if (act === "guide-reset") { resetEntry(a.dataset.id); return true; }
  if (act === "guide-del") { resetEntry(a.dataset.id, true); return true; }
  if (act === "guide-add") { const sp = byId(a.dataset.id); if (sp) addFn(sp.kind, C.activeTank()?.id, { name: sp.name, species: sp.sci }); return true; }
  return false;
}

// Datalist options for the add flow.
export const optionsFor = (kind) => search("", kind === "plant" ? ["plant"] : kind === "fish" || kind === "invert" ? ["fish", "invert"] : null).map((s) => `<option value="${esc(s.name)}"></option>`).join("");
export const findByName = (n) => SPECIES.find((s) => s.name.toLowerCase() === String(n || "").trim().toLowerCase()) || null;


/* ------------------------------------------------------- editing entries */
const GAL_L = GAL;
const numv = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);
const pair = (a, b) => (a == null && b == null ? null : [a ?? b, b ?? a]);

function editEntry(sp) {
  const isNew = !sp, e = sp || { id: "custom-" + Date.now().toString(36), kind: "fish", name: "", sci: "", aka: [], links: [] };
  const un = u();
  const t = e.t || [], p = e.ph || [], g = e.gh || [];
  const s = C.sheet("");
  const inp = (id, label, value, extra = "") => `<div class="field"><label>${label}</label><input class="input" id="${id}" value="${esc(value ?? "")}" ${extra}></div>`;
  const num = (id, label, value) => inp(id, label, value, `type="number" inputmode="decimal" step="any"`);
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">${isNew ? "Add your own entry" : "Edit entry"}</h2></div><div class="body">
  ${inp("e-name", "Name", e.name)}${inp("e-sci", "Scientific name", e.sci)}
  ${inp("e-aka", "Other names (comma separated)", (e.aka || []).join(", "))}
  <div class="field"><label>Type</label><select class="select" id="e-kind">${[["fish", "Fish"], ["invert", "Shrimp and snails"], ["plant", "Plant"]].map(([v, l]) => `<option value="${v}" ${e.kind === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
  <div id="e-animal">
    ${num("e-gal", `Minimum tank (${U.volLabel(un)})`, e.minGal ? U.volToDisplay(e.minGal * GAL_L, un) : "")}
    ${num("e-size", `Adult size (${U.lenLabel(un)})`, e.sizeIn ? U.lenToDisplay(e.sizeIn * 2.54, un) : "")}
    ${num("e-group", "Group size (1 = singly or pairs)", e.group)}
    ${inp("e-temper", "Temperament", e.temper)}${inp("e-level", "Swims in", e.level)}${inp("e-diet", "Diet", e.diet)}
  </div>
  <div id="e-plant">${inp("e-light", "Light", e.light)}${inp("e-co2", "CO2", e.co2)}${inp("e-grow", "Growth", e.grow)}${inp("e-place", "Placement", e.place)}</div>
  <div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${num("e-tlo", `Temperature low (${U.tempLabel(un)})`, t[0] != null ? U.tempToDisplay(t[0], un) : "")}${num("e-thi", `Temperature high (${U.tempLabel(un)})`, t[1] != null ? U.tempToDisplay(t[1], un) : "")}</div>
  <div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${num("e-plo", "pH low", p[0])}${num("e-phi", "pH high", p[1])}</div>
  <div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${num("e-glo", "GH low (dGH)", g[0])}${num("e-ghi", "GH high (dGH)", g[1])}</div>
  <div class="field"><label>Notes</label><textarea class="textarea" id="e-notes">${esc(e.notes || "")}</textarea></div>
  <div class="field"><label>Your source links (one per line: name | address)</label><textarea class="textarea" id="e-links" placeholder="Aquarium Co-op care guide | https://...">${esc((e.links || []).map((l) => `${l.label} | ${l.url}`).join("\n"))}</textarea></div>
  <p class="hint">Leave a figure blank if it is not known. Your changes are kept on top of the built-in data, and you can reset an entry to the original at any time.</p></div>
  <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="e-save">Save</button></div>`;
  const R = s.root, q = (id) => R.querySelector("#" + id);
  const sync = () => { const pl = q("e-kind").value === "plant"; q("e-animal").style.display = pl ? "none" : ""; q("e-plant").style.display = pl ? "" : "none"; };
  q("e-kind").onchange = sync; sync();
  R.querySelector("[data-x]").onclick = s.close; R.querySelector("[data-x2]").onclick = s.close;
  q("e-save").onclick = async (ev) => {
    const name = q("e-name").value.trim();
    if (!name) return C.toast("Give it a name", true);
    const kind = q("e-kind").value;
    const links = q("e-links").value.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf("|"); const label = i > -1 ? l.slice(0, i).trim() : ""; let url = (i > -1 ? l.slice(i + 1) : l).trim(); if (url && !/^https?:\/\//i.test(url)) url = "https://" + url; return { label: label || url, url }; });
    const gal = numv(q("e-gal").value), size = numv(q("e-size").value);
    const data = {
      name, sci: q("e-sci").value.trim(), kind, aka: q("e-aka").value.split(",").map((x) => x.trim()).filter(Boolean),
      minGal: kind === "plant" || gal == null ? null : U.volFromInput(gal, un) / GAL_L,
      sizeIn: kind === "plant" || size == null ? null : U.lenFromInput(size, un) / 2.54,
      group: kind === "plant" ? null : numv(q("e-group").value),
      temper: q("e-temper").value.trim(), level: q("e-level").value.trim(), diet: q("e-diet").value.trim(),
      light: q("e-light").value.trim(), co2: q("e-co2").value.trim(), grow: q("e-grow").value.trim(), place: q("e-place").value.trim(),
      t: pair(U.tempFromInput(q("e-tlo").value, un), U.tempFromInput(q("e-thi").value, un)),
      ph: pair(numv(q("e-plo").value), numv(q("e-phi").value)), gh: pair(numv(q("e-glo").value), numv(q("e-ghi").value)),
      notes: q("e-notes").value.trim(), links,
    };
    if (data.t) data.t = data.t.map((x) => Math.round(x * 100) / 100);
    ev.target.disabled = true;
    try {
      const row = await db.saveSpeciesEdit({ user_id: C.state.user.id, species_id: e.id, data, updated_at: new Date().toISOString() });
      const rows = (await db.speciesEdits()); setEdits(rows);
      s.close(); C.toast("Saved"); location.hash = "#/guide/" + e.id; C.render();
    } catch (err) { C.toast(err.message || "Could not save", true); ev.target.disabled = false; }
  };
}

async function resetEntry(id, remove) {
  try {
    await db.deleteSpeciesEdit(id);
    setEdits(await db.speciesEdits());
    C.toast(remove ? "Deleted" : "Reset to original");
    if (remove) location.hash = "#/guide"; C.render();
  } catch (e) { C.toast(e.message || "Could not save", true); }
}
