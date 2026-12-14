// Imports log entries from a CSV exported by another aquarium app. Old tanks become past (archived) tanks.
import { db } from "./db.js";
import * as MD from "./media.js";

let C = null;
export function init(ctx) { C = ctx; }
const st = () => C.state;
const esc = (s) => C.esc(s);

/* ------------------------------------------------------------------ CSV */
export function parseCSV(text) {
  text = text.replace(/^﻿/, "");
  const first = text.split(/\r?\n/, 1)[0] || "";
  const delim = [",", ";", "\t"].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some((x) => x.trim() !== "")) rows.push(row);
  if (!rows.length) return { headers: [], rows: [] };
  const headers = rows[0].map((h, i) => h.trim() || "Column " + (i + 1));
  return { headers, rows: rows.slice(1).map((r) => headers.map((_, i) => (r[i] ?? "").trim())) };
}

// Turns "2024-03-05", "03/05/2024", "5 Mar 2024", "Mar 5, 2024 3:30 PM" and similar into { iso: "YYYY-MM-DD", time: "HH:MM" | null }.
export function parseDate(v, dmy = false) {
  v = String(v || "").trim(); if (!v) return null;
  const tm = v.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i);
  let time = null;
  if (tm) { let h = +tm[1]; const ap = (tm[3] || "").toLowerCase(); if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0; time = String(h).padStart(2, "0") + ":" + tm[2]; }
  const pad = (n) => String(n).padStart(2, "0");
  let m;
  if ((m = v.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return { iso: `${m[1]}-${pad(m[2])}-${pad(m[3])}`, time };
  if ((m = v.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) { let [a, b, y] = [+m[1], +m[2], +m[3]]; if (y < 100) y += 2000; let [d, mo] = dmy ? [a, b] : [b, a]; if (mo > 12 && d <= 12) [d, mo] = [mo, d]; if (mo > 12 || d > 31) return null; return { iso: `${y}-${pad(mo)}-${pad(d)}`, time }; }
  const mon = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  if ((m = v.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/)) && mon.includes(m[2].toLowerCase())) return { iso: `${m[3]}-${pad(mon.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}`, time };
  if ((m = v.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/)) && mon.includes(m[1].toLowerCase())) return { iso: `${m[3]}-${pad(mon.indexOf(m[1].toLowerCase()) + 1)}-${pad(m[2])}`, time };
  return null;
}
const looksDMY = (vals) => vals.some((v) => { const m = String(v).match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/); return m && +m[1] > 12; });

/* --------------------------------------------------------- interpretation */
const DEATH = /(\u{1F480}|\b(died|dead|death|deceased|lost|loss|passed away|rip)\b)/iu;
const EV_RULES = [
  [DEATH, "death"],
  [/\b(rehom|gave away|sold|traded|to quarantine)/i, "removal"],
  [/(plant 4\.0|aquasky|nicrew|\blights?\b|\blighting\b|photoperiod|lumens|\bpar\b|\bdimm)/i, "lighting"],
  [/\b(algae|cyano|bba|diatom|outbreak)\b/i, "algae"],
  [/\b(medic|treat|dose|dosing|fertili[sz]|fertz|fert\b|root tabs?|ich\b|salt|antibiotic|seachem|easy green|white spots?)/i, "treatment"],
  [/\b(added|new|introduc|stocked|adopt|bought|purchase|transferred|returned)\b.*\b(fish|tetras?|swordtails?|shrimp|plants?|cardinals?|rainbow|snails?|anubias|hornwort|nymphoides|wisteria|vallisneria)/i, "addition"],
  [/\b(added|installed|upgrade|attempted to fix|changed|replaced)\b.*\b(heater|filter|pump|rocks?|driftwood|airstones?|gauge|upgrade|sponge)/i, "equipment"],
  [/\b(added fish)\b/i, "addition"],
  [/\b(trim|prun|replant|scape|rescape|rearrang|moved|removed)\b/i, "scape"],
  [/\b(feed|fed|food|tubifex|worms)\b/i, "feeding"],
];
const CAT_RULES = [[/(\d\s*%|\bwater ?change|\bwc\b|partial|top[ -]?(off|up)|refill)/i, "water"], [/\b(test|ph|ammonia|nitrite|nitrate|kh|gh|tds|reading|parameter)\b/i, "testing"], [/\b(filter|media|sponge|cartridge|impeller|canister|prefilter|carbon|purigen)/i, "filter"], [/\b(scrape|sand vac|vacuum|gravel|rinse|clean|till)/i, "care"]];
export function classify(text, mode) {
  if (mode === "maint") return { type: "log", category: guessCat(text) };
  if (mode === "events") return { type: "event", kind: "note" };
  // long free-text entries are notes even when they mention a chore word
  const short = text.trim().length <= 40 || /^[~\d]/.test(text.trim());
  const cat = short ? CAT_RULES.find(([re]) => re.test(text)) : null;
  if (cat && /\d\s*%|water ?change|top[ -]?up/i.test(text) && !DEATH.test(text)) return { type: "log", category: cat[1] };
  for (const [re, kind] of EV_RULES) if (re.test(text)) return { type: "event", kind };
  if (cat) return { type: "log", category: cat[1] };
  return { type: "event", kind: "note" };
}
const guessCat = (t) => { for (const [re, c] of CAT_RULES) if (re.test(t)) return c; return "care"; };
// "~30% out, 40% in" -> 30 (the part taken out); "12.5% top-up" -> 12.5
export function waterPct(t) {
  const m = t.match(/(\d+(?:\.\d+)?)\s*%\s*out/i) || t.match(/(\d+(?:\.\d+)?)\s*%/);
  const v = m ? parseFloat(m[1]) : NaN; return Number.isFinite(v) && v <= 100 ? v : null;
}
const guessCol = (headers, res) => { const i = headers.findIndex((h) => res.some((r) => r.test(h))); return i < 0 ? "" : String(i); };
const nameFromFile = (f) => f.replace(/\.[a-z]+$/i, "").replace(/^[0-9a-f]{8}-/i, "").replace(/[_-]?(diaries|diary|measurements|log|logs)$/i, "").replace(/[_]+/g, " ").trim() || "Imported tank";

/* ------------------------------------------------------------------- UI */
export function openImport() {
  const s = C.sheet("");
  const S = { stage: "pick", kind: "diary", csv: null, map: {}, mode: "auto", split: "1", tankSel: "new", tankName: "", fileName: "", dmy: false, tempF: "1", result: null };
  const R = s.root;
  const hd = (t) => `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">${t}</h2></div>`;
  const tankPick = () => `<div class="field"><label>Tank</label><select class="select" id="im-tsel"><option value="new" ${S.tankSel === "new" ? "selected" : ""}>Create as a past tank</option>${st().tanks.map((t) => `<option value="${t.id}" ${S.tankSel === t.id ? "selected" : ""}>Add to ${esc(t.name)}</option>`).join("")}</select></div>
    <div class="field" ${S.tankSel === "new" ? "" : "hidden"}><label>Name for the past tank</label><input class="input" id="im-tname" value="${esc(S.tankName)}"></div>`;
  const draw = () => {
    if (S.stage === "pick") R.innerHTML = `${hd("Import from CSV")}<div class="body">
      <p class="lead">Bring in a tank diary (date, description) or water test measurements (parameter, value, createdAt) from your old app. Import one file at a time. Old tanks become past tanks. Nothing is saved until you confirm.</p>
      <button class="btn primary" data-choose>Choose a CSV file</button><p class="hint" style="margin-top:12px">Comma, semicolon or tab separated files all work.</p></div>`;
    else if (S.stage === "map") (S.kind === "measure" ? measureUi : diaryUi)();
    else R.innerHTML = `<div class="top"><span style="flex:1"></span></div><div class="body"><h2>Import finished</h2><p class="lead">${S.result}</p><div class="row-btns" style="flex-direction:column"><button class="btn primary" data-x>Done</button><a class="btn ghost" href="#/tanks" data-x style="text-align:center;text-decoration:none">See my tanks</a></div></div>`;
    R.querySelectorAll("[data-x]").forEach((b) => (b.onclick = s.close));
    const ch = R.querySelector("[data-choose]");
    if (ch) ch.onclick = async () => {
      const f = (await pickCsv())[0]; if (!f) return;
      try {
        const csv = parseCSV(await f.text());
        if (!csv.headers.length || !csv.rows.length) return C.toast("That file looks empty", true);
        S.csv = csv; S.fileName = f.name; S.tankName = nameFromFile(f.name);
        const h = csv.headers, low = h.map((x) => x.toLowerCase());
        S.kind = low.includes("parameter") && low.includes("value") ? "measure" : "diary";
        S.map = S.kind === "measure"
          ? { param: String(low.indexOf("parameter")), value: String(low.indexOf("value")), date: guessCol(h, [/created|date|time|when/i]) }
          : { date: guessCol(h, [/date|when|day|time/i]), tank: guessCol(h, [/tank|aquarium/i]), title: guessCol(h, [/description|task|type|action|activity|event|what|title|name/i]), notes: guessCol(h, [/note|comment|detail|remark|memo/i]), amount: guessCol(h, [/percent|%|amount|volume/i]) };
        if (S.map.title === S.map.notes) S.map.notes = "";
        S.dmy = looksDMY(csv.rows.map((r) => r[+S.map.date] || ""));
        const ex = st().tanks.find((t) => t.name.trim().toLowerCase() === S.tankName.toLowerCase());
        S.tankSel = ex ? ex.id : "new";
        S.stage = "map"; draw();
      } catch (e) { C.toast("Could not read that file: " + e.message, true); }
    };
  };
  const colSel = (id, label, optional) => `<div class="field"><label>${label}${optional ? " (optional)" : ""}</label><select class="select" id="im-${id}"><option value="">${optional ? "None" : "Choose"}</option>${S.csv.headers.map((h, i) => `<option value="${i}" ${S.map[id] === String(i) ? "selected" : ""}>${esc(h)}</option>`).join("")}</select></div>`;
  const g = (r, k) => (S.map[k] === "" || S.map[k] == null ? "" : r[+S.map[k]] || "");
  const wire = (redraw) => {
    R.querySelectorAll("select[id^=im-],input[id^=im-]").forEach((el) => (el.onchange = () => {
      for (const k of Object.keys(S.map)) { const e = R.querySelector("#im-" + k); if (e) S.map[k] = e.value; }
      const v = (id) => R.querySelector("#" + id)?.value;
      if (v("im-dmy") != null) S.dmy = v("im-dmy") === "1";
      if (v("im-mode") != null) S.mode = v("im-mode");
      if (v("im-split") != null) S.split = v("im-split");
      if (v("im-tempf") != null) S.tempF = v("im-tempf");
      if (v("im-tsel") != null) S.tankSel = v("im-tsel");
      if (v("im-tname") != null) S.tankName = v("im-tname");
      redraw();
    }));
    R.querySelector("[data-back]").onclick = () => { S.stage = "pick"; draw(); };
  };
  const entries = () => {
    const out = [];
    for (const r of S.csv.rows) {
      const d = parseDate(g(r, "date"), S.dmy); if (!d) { out.push(null); continue; }
      const tankName = g(r, "tank") || S.tankName || "Imported tank", extra = g(r, "notes"), amount = g(r, "amount");
      const raw = g(r, "title") || "Entry";
      const parts = S.split === "1" ? raw.split(/\r?\n+/).map((x) => x.trim()).filter(Boolean) : [raw.replace(/\s*\n+\s*/g, ". ")];
      for (const t of parts) out.push({ d, tankName, title: t, notes: extra, amount, cls: classify(t + " " + extra, S.mode) });
    }
    return out;
  };
  const diaryUi = () => {
    const all = entries(), ok = all.filter(Boolean), bad = all.length - ok.length;
    const hasTankCol = S.map.tank !== "";
    const ev = ok.filter((r) => r.cls.type === "event").length;
    R.innerHTML = `${hd("Match the columns")}<div class="body">
      <p class="lead">${esc(S.fileName)}: ${S.csv.rows.length} rows.</p>
      ${colSel("date", "Date")}${colSel("title", "What was done (description)")}${colSel("tank", "Tank name column", true)}${colSel("notes", "Extra notes", true)}
      ${hasTankCol ? "" : tankPick()}
      <div class="field"><label>Dates are written as</label><select class="select" id="im-dmy"><option value="0" ${S.dmy ? "" : "selected"}>Month first (12/31/2024) or 2024-12-31</option><option value="1" ${S.dmy ? "selected" : ""}>Day first (31/12/2024)</option></select></div>
      <div class="field"><label>Entries with several lines</label><select class="select" id="im-split"><option value="1" ${S.split === "1" ? "selected" : ""}>Split into one item per line</option><option value="0" ${S.split === "0" ? "selected" : ""}>Keep each entry together</option></select></div>
      <div class="field"><label>Treat rows as</label><select class="select" id="im-mode"><option value="auto" ${S.mode === "auto" ? "selected" : ""}>Detect: water changes and chores as maintenance, the rest as events</option><option value="maint" ${S.mode === "maint" ? "selected" : ""}>All maintenance entries</option><option value="events" ${S.mode === "events" ? "selected" : ""}>All timeline events</option></select></div>
      <div class="dsec">Preview</div><div class="list">${ok.slice(0, 6).map((r) => `<div class="item"><div>${esc(r.title.slice(0, 60))}<div class="sub">${esc(r.d.iso)} - ${r.cls.type === "event" ? "Event: " + esc(r.cls.kind) : "Maintenance: " + esc(r.cls.category) + (r.cls.category === "water" && waterPct(r.title) ? " " + waterPct(r.title) + "%" : "")}</div></div></div>`).join("") || `<div class="card empty">No readable dates yet.</div>`}</div>
      <p class="hint" style="margin-top:8px">${ok.length} items ready (${ev} as events)${bad ? `, ${bad} rows skipped because the date could not be read` : ""}. Items already in the app on the same day with the same text are skipped. Deaths and additions are recorded in the timeline only; your current livestock list is not changed.</p></div>
      <div class="foot"><button class="btn ghost" data-back>Back</button><button class="btn primary" id="im-go" ${ok.length ? "" : "disabled"}>Import ${ok.length}</button></div>`;
    wire(diaryUi);
    R.querySelector("#im-go").onclick = (e) => go(e.target, () => runDiary(ok, bad));
  };
  const measureRows = () => {
    const pts = []; let bad = 0;
    for (const r of S.csv.rows) {
      const d = parseDate(g(r, "date"), S.dmy), name = g(r, "param"), v = parseFloat(g(r, "value"));
      if (!d || !name || !Number.isFinite(v)) { bad++; continue; }
      pts.push({ d, t: new Date(`${d.iso}T${d.time || "12:00"}:00Z`).getTime(), name, v });
    }
    // readings within 30 minutes of each other belong to one test
    pts.sort((a, b) => a.t - b.t);
    const tests = []; let cur = null, last = 0;
    for (const p of pts) { if (!cur || p.t - last > 30 * 60000) { cur = { d: p.d, vals: [] }; tests.push(cur); } last = p.t; cur.vals.push({ name: p.name, v: p.v }); }
    return { tests, bad };
  };
  const measureUi = () => {
    const { tests, bad } = measureRows(), params = {};
    tests.forEach((t) => t.vals.forEach((x) => (params[x.name] = (params[x.name] || 0) + 1)));
    const hasTemp = Object.keys(params).some((k) => /temp/i.test(k));
    R.innerHTML = `${hd("Import water tests")}<div class="body">
      <p class="lead">${esc(S.fileName)}: ${S.csv.rows.length} readings across ${tests.length} test days.</p>
      ${colSel("param", "Parameter")}${colSel("value", "Value")}${colSel("date", "Date and time")}
      ${tankPick()}
      ${hasTemp ? `<div class="field"><label>Temperature readings are in (stored as entered)</label><select class="select" id="im-tempf"><option value="1" ${S.tempF === "1" ? "selected" : ""}>Fahrenheit</option><option value="0" ${S.tempF === "0" ? "selected" : ""}>Celsius</option></select></div>` : ""}
      <div class="field"><label>Dates are written as</label><select class="select" id="im-dmy"><option value="0" ${S.dmy ? "" : "selected"}>Month first or 2024-12-31</option><option value="1" ${S.dmy ? "selected" : ""}>Day first</option></select></div>
      <div class="dsec">Parameters found</div><div class="list">${Object.entries(params).map(([k, n]) => `<div class="item"><div>${esc(k)}</div><span class="end">${n}</span></div>`).join("")}</div>
      <p class="hint" style="margin-top:8px">Readings taken within 30 minutes of each other are grouped into one test. Tests already in the app at the same time are skipped.${bad ? ` ${bad} rows had no readable date or value.` : ""}</p></div>
      <div class="foot"><button class="btn ghost" data-back>Back</button><button class="btn primary" id="im-go" ${tests.length ? "" : "disabled"}>Import ${tests.length} tests</button></div>`;
    wire(measureUi);
    R.querySelector("#im-go").onclick = (e) => go(e.target, () => runMeasure(tests, bad));
  };
  const go = async (btn, fn) => { btn.disabled = true; btn.textContent = "Importing..."; try { S.result = await fn(); S.stage = "done"; draw(); } catch (er) { C.toast(er.message || "Import failed", true); btn.disabled = false; btn.textContent = "Import"; } };
  const tankFor = async (name, dates) => {
    if (S.tankSel !== "new" && !(S.map.tank !== "" && S.kind === "diary")) return S.tankSel;
    const ex = st().tanks.find((t) => t.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (ex) return ex.id;
    const ds = dates.slice().sort();
    const t = await db.addTank({ name, water_type: "freshwater", archived: true, setup_date: ds[0], ended_on: ds[ds.length - 1], notes: "Imported from " + S.fileName });
    st().tanks.push(t); return t.id;
  };
  const runDiary = async (ok, bad) => {
    const names = [...new Set(ok.map((r) => r.tankName))], idOf = {};
    for (const n of names) idOf[n] = await tankFor(S.map.tank !== "" ? n : S.tankName, ok.filter((r) => r.tankName === n).map((r) => r.d.iso));
    const existLogs = new Set(st().logs.map((l) => l.tank_id + "|" + MD.dayOf(l.done_at) + "|" + l.task_name.toLowerCase() + "|" + (l.category === "water" ? (l.amount_pct ?? "") : "")));
    const existEv = new Set(st().events.map((e) => e.tank_id + "|" + MD.dayOf(e.happened_at) + "|" + e.title.toLowerCase()));
    const logs = [], evs = []; let skipped = 0;
    for (const r of ok) {
      const tank_id = idOf[r.tankName], when = new Date(`${r.d.iso}T${r.d.time || "12:00"}:00`).toISOString(), title = r.title.length > 80 ? r.title.slice(0, 77) + "..." : r.title, key = tank_id + "|" + r.d.iso + "|" + title.toLowerCase();
      if (r.cls.type === "event") { if (existEv.has(key)) { skipped++; continue; } existEv.add(key); evs.push({ tank_id, kind: r.cls.kind, happened_at: when, title, detail: [title !== r.title ? r.title : "", r.notes].filter(Boolean).join("\n") || null }); }
      else { const cat0 = r.cls.category, nm0 = cat0 === "water" ? (/top[ -]?up/i.test(r.title) ? "Water top-up" : "Water change") : title, lk = tank_id + "|" + r.d.iso + "|" + nm0.toLowerCase() + "|" + (cat0 === "water" ? (waterPct(r.title) ?? "") : ""); if (existLogs.has(lk)) { skipped++; continue; } existLogs.add(lk); const cat = r.cls.category; const amt = cat === "water" ? (waterPct(r.title) ?? parseFloat(String(r.amount).replace(/[^0-9.]/g, ""))) : null; const pct = Number.isFinite(amt) && amt <= 100 ? amt : null, nice = cat === "water" ? (/top[ -]?up/i.test(r.title) ? "Water top-up" : "Water change") : title; logs.push({ tank_id, task_id: null, task_name: nice, category: cat, done_at: when, amount_pct: pct, notes: [nice !== title ? r.title : "", r.notes].filter(Boolean).join("\n") || null }); }
    }
    st().logs.push(...(await db.bulkInsert("aq_task_logs", logs)));
    st().events.push(...(await db.bulkInsert("aq_events", evs)));
    C.render();
    return `${logs.length} maintenance entries and ${evs.length} timeline events were added${S.tankSel === "new" || S.map.tank !== "" ? " to the past tank" + (names.length > 1 ? "s" : "") : ""}.${skipped ? ` ${skipped} duplicates were skipped.` : ""}${bad ? ` ${bad} rows had no readable date.` : ""}`;
  };
  const runMeasure = async (tests, bad) => {
    const tank_id = await tankFor(S.tankName, tests.map((t) => t.d.iso));
    const have = new Set(st().tests.filter((t) => t.tank_id === tank_id).map((t) => +new Date(t.tested_at)));
    const fresh = tests.filter((t) => !have.has(+new Date(`${t.d.iso}T${t.d.time || "12:00"}:00`)));
    const rows = fresh.map((t) => ({ tank_id, tested_at: new Date(`${t.d.iso}T${t.d.time || "12:00"}:00`).toISOString(), notes: "Imported" }));
    const made = await db.bulkInsert("aq_tests", rows);
    const vals = [];
    made.forEach((m, i) => fresh[i].vals.forEach((x) => {
      const temp = /temp/i.test(x.name), canon = /^ph$/i.test(x.name) ? "pH" : temp ? "Temperature" : x.name;
      vals.push({ test_id: m.id, param_id: null, param_name: canon, unit: temp ? (S.tempF === "1" ? "°F" : "°C") : /^ph$/i.test(x.name) ? "" : "ppm", value: x.v });
    }));
    const mv = await db.bulkInsert("aq_test_values", vals);
    st().tests.push(...made); st().testValues.push(...mv);
    C.render();
    return `${made.length} water tests with ${mv.length} readings were added.${fresh.length < tests.length ? ` ${tests.length - fresh.length} duplicates were skipped.` : ""}${bad ? ` ${bad} rows were unreadable.` : ""}`;
  };
  draw();
}
async function pickCsv() {
  return new Promise((res) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = ".csv,.txt,text/csv,text/plain"; i.className = "hidden"; document.body.appendChild(i);
    const done = (v) => { i.remove(); res(v); }; i.onchange = () => done([...i.files]); i.addEventListener("cancel", () => done([])); i.click();
  });
}
export async function onAct(act) { if (act === "import-csv") return openImport(), true; return false; }
