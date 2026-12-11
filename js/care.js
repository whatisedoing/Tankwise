// Species guide pages and the care card that checks a logged animal or plant against its tank.
import * as U from "./units.js";
import * as T from "./tasks.js";
import { sb } from "./db.js";
import { SPECIES, byId, match, search } from "./species.js";

let C = null, addFn = null;
export function init(ctx, addStock) { C = ctx; addFn = addStock; }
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
  if (sp.kind === "plant") return `<div class="stats">${f("Light", sp.light)}${f("CO2", sp.co2)}${f("Growth", sp.grow)}${f("Placement", sp.place)}</div>`;
  return `<div class="stats">${f("Adult size", `${U.lenToDisplay(sp.sizeIn * 2.54, u())} ${U.lenLabel(u())}`)}${f("Temperament", sp.temper)}${f("Swims in", sp.level)}${f("Keep in", sp.group > 1 ? `Groups of ${sp.group}+` : "Singly or pairs")}</div><p class="hint" style="margin:10px 2px 0">Eats: ${esc(sp.diet)}</p>`;
}

// Shown on a fish or plant page. item is the logged livestock row.
export function careCard(item) {
  const sp = match(item);
  const tank = st().tanks.find((t) => t.id === item.tank_id);
  const ask = `<button class="btn secondary" data-act="ask-advice" data-kind="stock" data-id="${item.id}" style="margin-top:12px">Ask for advice</button>`;
  if (!sp) return `<div class="section-title">Care guide</div><div class="card empty">No guide entry matches this name yet. You can still ask for advice, or browse the <a href="#/guide">species guide</a>.${ask}</div>`;
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Care guide</span><a class="btn secondary sm" href="#/guide/${sp.id}">Full entry</a></div>
  <div class="card"><div class="sub" style="margin-bottom:10px">Matched to <b>${esc(sp.name)}</b> <i>${esc(sp.sci)}</i></div>${facts(sp)}</div>
  <div class="section-title">How your tank compares</div>${checkRows(checks(sp, tank, item))}
  ${sp.notes ? `<div class="card" style="margin-top:10px">${esc(sp.notes)}</div>` : ""}${ask}`;
}

/* ----------------------------------------------------------- guide pages */
const TABS = [["all", "All"], ["fish", "Fish"], ["invert", "Shrimp and snails"], ["plant", "Plants"]];

export function pageGuide(id) {
  if (id && byId(id)) return guideEntry(byId(id));
  const tab = TABS.find((t) => t[0] === id)?.[0] || "all";
  const list = SPECIES.filter((s) => tab === "all" || s.kind === tab);
  return `<a class="back" href="#/life">&larr; Fish and plants</a>
  <div class="pagehead"><div><h1>Species guide</h1><div class="sub">${SPECIES.length} entries - general guidance</div></div></div>
  <div class="pad"><div class="tabs gtabs">${TABS.map(([k, l]) => `<a href="#/guide/${k}" class="${tab === k ? "on" : ""}">${l}</a>`).join("")}</div>
  <div class="field"><input class="input" id="g-search" type="search" placeholder="Search by name" autocomplete="off"></div>
  <div class="list" id="g-list">${list.map((s) => `<a class="item" href="#/guide/${s.id}" data-n="${esc((s.name + " " + s.sci).toLowerCase())}"><div>${esc(s.name)}<div class="sub"><i>${esc(s.sci)}</i></div></div><span class="end">${s.kind === "plant" ? esc(s.light + " light") : s.minGal + " gal+"}</span></a>`).join("")}</div>
  <p class="hint" style="margin-top:12px">Ranges are typical for healthy, captive-bred stock. Treat them as a starting point, and check with a source you trust for anything unusual.</p></div>`;
}

function guideEntry(sp) {
  const tank = C.activeTank();
  const rows = checks(sp, tank, null).filter((r) => r.label !== "Group size");
  const have = st().livestock.find((x) => x.is_active && x.tank_id === tank?.id && match(x)?.id === sp.id);
  return `<a class="back" href="#/guide/${sp.kind === "plant" ? "plant" : sp.kind}">&larr; Species guide</a>
  <div class="pagehead"><div><h1>${esc(sp.name)}</h1><div class="sub"><i>${esc(sp.sci)}</i> - ${esc(KIND_LABEL[sp.kind])}</div></div></div>
  <div class="pad"><div class="card" style="margin-top:10px">${facts(sp)}</div>
  ${sp.notes ? `<div class="card" style="margin-top:10px">${esc(sp.notes)}</div>` : ""}
  <div class="section-title">Water it prefers</div><div class="card"><div class="stats"><div class="stat"><div class="k">Temperature</div><div class="v">${esc(tempRange(sp.t))}</div></div><div class="stat"><div class="k">pH</div><div class="v">${esc(range(sp.ph))}</div></div><div class="stat"><div class="k">Hardness</div><div class="v">${esc(ghRange(sp.gh))}</div></div>${sp.minGal ? `<div class="stat"><div class="k">Min tank</div><div class="v">${U.volToDisplay(sp.minGal * GAL, u())} ${U.volLabel(u())}</div></div>` : ""}</div></div>
  ${tank ? `<div class="section-title">Would it suit ${esc(tank.name)}?</div>${checkRows(rows)}` : ""}
  <div class="row-btns" style="margin-top:16px">${have ? `<a class="btn secondary" href="#/stock/${have.id}">Already in this tank</a>` : `<button class="btn primary" data-act="guide-add" data-id="${sp.id}">Add to my tank</button>`}<button class="btn ghost" data-act="ask-advice" data-kind="species" data-id="${sp.id}">Ask for advice</button></div>
  </div>`;
}

export function afterRender() {
  const s = document.getElementById("g-search");
  if (!s) return;
  s.oninput = () => { const q = s.value.trim().toLowerCase(); document.querySelectorAll("#g-list [data-n]").forEach((a) => { a.style.display = !q || a.dataset.n.includes(q) ? "" : "none"; }); };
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
  if (act === "guide-add") { const sp = byId(a.dataset.id); if (sp) addFn(sp.kind, C.activeTank()?.id, { name: sp.name, species: sp.sci }); return true; }
  return false;
}

// Datalist options for the add flow.
export const optionsFor = (kind) => search("", kind === "plant" ? ["plant"] : kind === "fish" || kind === "invert" ? ["fish", "invert"] : null).map((s) => `<option value="${esc(s.name)}"></option>`).join("");
export const findByName = (n) => SPECIES.find((s) => s.name.toLowerCase() === String(n || "").trim().toLowerCase()) || null;
