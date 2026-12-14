// Maintenance: tasks, reminders, health rings, streaks, badges and the daily log.
import { db } from "./db.js";
import * as T from "./tasks.js";
import * as DT from "./dt.js";
import * as CAL from "./calendar.js";
import * as MD from "./media.js";
import * as F from "./filter.js";
import * as TL from "./timeline.js";

let C = null; // context handed over by app.js
export function init(ctx) { C = ctx; }

const GEM = { lime: "#C2D65A", vio: "#A86BE0", orc: "#E394CF", terra: "#D4825C", sand: "#E0C48A" };
const WD = ["S", "M", "T", "W", "T", "F", "S"];
const WDN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const st = () => C.state;
const tank = () => C.activeTank();
const tankTasks = (id) => st().tasks.filter((t) => t.tank_id === id);
const tankLogs = (id) => st().logs.filter((l) => l.tank_id === id);
const esc = (s) => C.esc(s);

export async function load() {
  const [tasks, logs, badges] = await Promise.all([db.tasks(), db.logs(), db.badges()]);
  st().tasks = tasks; st().logs = logs; st().badges = badges;
}

export function health(tankId = tank()?.id) {
  if (!tankId) return { items: [], scores: {}, overall: null, label: "No data yet" };
  return T.healthFor(tankTasks(tankId), tankLogs(tankId));
}
function streakFor(tankId) { return T.streaks(tankTasks(tankId), tankLogs(tankId)); }

function progress() {
  const best = Math.max(0, ...st().tanks.map((t) => streakFor(t.id).best));
  return T.badgeProgress({ logs: st().logs, bestStreak: best });
}
async function syncBadges() {
  const prog = progress();
  const have = new Set(st().badges.map((b) => b.badge_key));
  const all = T.allBadges(prog);
  const fresh = all.filter((b) => b.earned && !have.has(b.key));
  if (fresh.length) {
    try {
      await db.addBadges(fresh.map((b) => ({ user_id: st().user.id, badge_key: b.key })));
      const now = new Date().toISOString();
      fresh.forEach((b) => st().badges.push({ badge_key: b.key, earned_at: now }));
    } catch (e) { console.error(e); return []; }
  }
  return fresh;
}

/* ----------------------------------------------------------------- visuals */
function rings(size, scores, overall) {
  const defs = [[48, T.CATS.water.color, "water"], [39, T.CATS.testing.color, "testing"], [30, T.CATS.filter.color, "filter"], [21, T.CATS.care.color, "care"]];
  const body = defs.map(([r, c, k]) => {
    const circ = 2 * Math.PI * r, v = scores[k] ?? 0;
    return `<circle r="${r}" fill="none" stroke="#4a306a" stroke-width="7"/>` +
      `<circle class="rg" r="${r}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 ${circ}" data-dash="${(circ * v) / 100} ${circ}" transform="rotate(-90)" style="${v ? "" : "display:none"}"/>`;
  }).join("");
  return `<svg width="${size}" height="${size}" viewBox="-54 -54 108 108" role="img" aria-label="Tank health ${overall ?? "no data"}">${body}<text y="${size > 130 ? 9 : 6}" text-anchor="middle" font-size="${size > 130 ? 22 : 16}" font-weight="800" fill="#F1ECF6">${overall ?? "--"}</text></svg>`;
}

function gem(color, n, earned, size = 56) {
  const c = GEM[color] || GEM.sand;
  const fill = earned ? c : "none", stroke = earned ? "#F1ECF6" : "#573A72";
  return `<svg width="${size}" height="${size}" viewBox="0 0 60 60" aria-hidden="true"><path d="M30 4 L52 20 L44 52 L16 52 L8 20 Z" fill="${fill}" fill-opacity="${earned ? 0.92 : 0}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>${earned ? '<path d="M30 4 L38 24 L8 20 Z M30 4 L52 20 L38 24 Z" fill="#fff" fill-opacity=".22"/>' : ""}<text x="30" y="40" text-anchor="middle" font-size="${String(n).length > 2 ? 15 : 18}" font-weight="800" fill="${earned ? "#2D1A3C" : "#8F7BA6"}">${n}</text></svg>`;
}

function whenText(s) {
  if (s.kind === "overdue") return `Overdue ${s.dd} day${s.dd === 1 ? "" : "s"}`;
  if (s.kind === "due") return "Due today";
  if (s.dd === -1) return "Tomorrow";
  return `In ${-s.dd} days`;
}
function scheduleText(t) {
  if (t.schedule_type === "none") return "No schedule";
  if (t.schedule_type === "since_last") return `${t.interval_days} day${t.interval_days === 1 ? "" : "s"} after last done`;
  const e = t.repeat_every || 1;
  const time = t.time_of_day ? " at " + DT.fmtClock(t.time_of_day) : "";
  if (t.repeat_unit === "week") {
    const wd = (t.weekdays || []).map((d) => WDN[d]).join(", ");
    return `${e === 1 ? "Every week" : `Every ${e} weeks`}${wd ? " on " + wd : ""}${time}`;
  }
  return `Every ${e === 1 ? "" : e + " "}${t.repeat_unit}${e === 1 ? "" : "s"}${time}`;
}
export const catDot = (c) => `<span class="dot" style="background:${T.CATS[c]?.color || "#C9B7DA"}"></span>`;

/* ---------------------------------------------------------------- home bits */
export function homeHealth() {
  const t = tank();
  if (!t) return `<div class="card healthrow">${rings(104, {}, null)}<div style="flex:1"><h2>Welcome aboard</h2><p>Tap Log an Item to add your first tank.</p></div></div>`;
  const h = health(t.id);
  if (!h.items.length) return `<div class="card healthrow">${rings(104, {}, null)}<div style="flex:1"><h2>Tank health</h2><p>Add a few maintenance tasks and your rings will start to fill.</p><button class="btn secondary" style="min-height:40px;padding:8px 14px" data-act="setup-tasks">Set up my routine</button></div></div>`;
  const s = streakFor(t.id);
  return `<a class="card healthrow" href="#/stats" style="text-decoration:none;color:inherit">${rings(104, h.scores, h.overall)}<div style="flex:1"><h2>${esc(h.label)}</h2><p>${h.items.filter((x) => x.st.kind === "overdue").length ? "Some tasks are overdue." : "Everything is on track."}</p><span class="chip ${s.current ? "" : "dim"}">${s.current}-day streak</span></div></a>`;
}

export function homeComing() {
  const t = tank();
  if (!t) return `<div class="card empty">Add a tank to start scheduling tasks.</div>`;
  const h = health(t.id);
  if (!h.items.length) return `<div class="card empty">No tasks yet. Tap Maintenance to set up your routine.</div>`;
  const rows = h.items.filter((x) => x.st.kind !== "ok" || x.st.dd >= -3).slice(0, 6);
  if (!rows.length) return `<div class="card empty">Nothing due in the next few days.</div>`;
  return `<div class="list">${rows.map(({ task, st: s }) => `<div class="item">${catDot(task.category)}<div>${esc(task.name)}<div class="sub ${s.kind === "overdue" ? "over" : ""}">${whenText(s)}${task.remind && task.time_of_day ? " - " + DT.fmtClock(task.time_of_day) : ""}</div></div><button class="btn secondary done-btn" data-act="quick-done" data-id="${task.id}">Done</button></div>`).join("")}</div>`;
}

export function afterRender() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll("circle.rg").forEach((c) => c.setAttribute("stroke-dasharray", c.dataset.dash));
  }));
  const h = health();
  const hp = h.overall == null ? 1 : h.overall / 100;
  document.querySelectorAll(".hero").forEach((e) => e.style.setProperty("--hp", hp));
}

/* ------------------------------------------------------------------- stats */
export function pageStats(tab = "health", tankId = null) {
  const tabs = [["health", "Health"], ["water", "Water"], ["badges", "Badges"]];
  const t = (tankId && st().tanks.find((x) => x.id === tankId)) || tank();
  const head = `<div class="pagehead"><div><h1>Stats</h1><div class="sub">${t ? esc(t.name) + (t.archived ? " (past tank)" : "") : "No tank yet"}</div></div></div>
  <div class="pad"><div class="tabs">${tabs.map(([k, l]) => `<a href="#/stats/${k}${t && t.archived ? "/" + t.id : ""}" class="${tab === k ? "on" : ""}">${l}</a>`).join("")}</div>`;
  if (!t) return head + `<div class="card empty">Add a tank to see its health.</div></div>`;
  if (tab === "water") return head + C.waterTab(t) + "</div>";
  if (tab === "badges") return head + tabBadges() + "</div>";
  return head + tabHealth(t) + "</div>";
}

function tabHealth(t) {
  const h = health(t.id);
  if (!h.items.length) return `<div class="card empty">No scheduled tasks yet.<br><button class="btn primary" style="margin-top:14px" data-act="setup-tasks">Set up my routine</button></div>`;
  const s = streakFor(t.id);
  const legend = T.CAT_KEYS.map((k) => `<div class="legend"><span class="dot" style="background:${T.CATS[k].color}"></span><span>${T.CATS[k].label}</span><b>${h.scores[k] == null ? "-" : h.scores[k]}</b></div>`).join("");
  return `<div class="card bighealth">${rings(168, h.scores, h.overall)}<div class="lg"><h2>${esc(h.label)}</h2>${legend}</div></div>
  <div class="stats hs"><div class="stat"><div class="k">Clean-day streak</div><div class="v">${s.current}</div></div><div class="stat"><div class="k">Best streak</div><div class="v">${s.best}</div></div><div class="stat"><div class="k">Tasks logged</div><div class="v">${tankLogs(t.id).length}</div></div></div>
  <p class="hint" style="margin:6px 2px 0">A clean day is a day that ended with nothing overdue.</p>
  <div class="section-title">Task status</div><div class="list">${h.items.map(({ task, st: s2 }) => `<div class="item">${catDot(task.category)}<div>${esc(task.name)}<div class="sub ${s2.kind === "overdue" ? "over" : ""}">${whenText(s2)}</div></div><span class="end">${s2.score}</span></div>`).join("")}</div>`;
}

function tabTasks(t) {
  const list = tankTasks(t.id);
  const h = health(t.id);
  const stOf = (id) => h.items.find((x) => x.task.id === id)?.st;
  return `<div style="display:flex;gap:10px;margin-bottom:14px"><button class="btn primary" data-act="new-task">New task</button><button class="btn secondary" data-act="setup-tasks">Add suggestions</button></div>
  ${list.length ? `<div class="list">${list.map((x) => { const s = stOf(x.id); return `<a class="item" href="#/tasks/${x.id}">${catDot(x.category)}<div>${esc(x.name)}<div class="sub">${esc(scheduleText(x))}${x.remind && x.schedule_type !== "none" ? " - reminder on" : ""}</div></div><span class="end ${s?.kind === "overdue" ? "over" : ""}">${s ? whenText(s) : ""}</span></a>`; }).join("")}</div>` : `<div class="card empty">No tasks for this tank yet.</div>`}`;
}

function tabBadges() {
  const prog = progress();
  const have = new Set(st().badges.map((b) => b.badge_key));
  const all = T.allBadges(prog);
  const count = all.filter((b) => have.has(b.key) || b.earned).length;
  return `<p class="hint" style="margin:0 2px 8px">${count} of ${all.length} earned</p>` + T.BADGE_FAMILIES.map((f) => {
    const mine = all.filter((b) => b.family === f.id);
    return `<div class="section-title">${f.label} <span style="text-transform:none;letter-spacing:0;opacity:.7">- ${prog[f.id]} so far</span></div><div class="gems">${mine.map((b) => { const e = have.has(b.key) || b.earned; return `<div class="gembox ${e ? "" : "locked"}">${gem(b.color, b.level, e)}<small>${esc(b.label)}</small></div>`; }).join("")}</div>`;
  }).join("");
}

export function logRow(l) {
  const extra = [l.amount_pct ? l.amount_pct + "% changed" : "", l.notes || ""].filter(Boolean).join(" - ");
  return `<button class="item" style="text-align:left;width:100%" data-act="edit-log" data-id="${l.id}">${catDot(l.category)}<div>${esc(l.task_name)}<div class="sub">${DT.fmtTime(l.done_at)}${extra ? " - " + esc(extra) : ""}</div></div><span class="end">${C.ICON.edit}</span></button>`;
}

export function pageTasks() {
  const t = tank();
  const head = `<div class="pagehead"><div><h1>Tasks</h1><div class="sub">${t ? esc(t.name) : "No tank yet"}</div></div></div><div class="pad">`;
  return head + (t ? tabTasks(t) : `<div class="card empty">Add a tank to schedule tasks.</div>`) + "</div>";
}
// Called after a water test is saved: counts as doing the tank's testing tasks.
export async function logTestingTasks(tankId, iso) {
  const tasks = tankTasks(tankId).filter((x) => x.is_active && x.category === "testing" && x.schedule_type !== "none");
  if (tasks.length) {
    const rows = await db.addLogs(tasks.map((x) => ({ tank_id: tankId, task_id: x.id, task_name: x.name, category: "testing", done_at: iso })));
    st().logs.push(...rows);
  }
  const fresh = await syncBadges();
  C.render();
  return fresh;
}

/* ------------------------------------------------------------- click router */
export async function onAct(act, a) {
  if (act === "maintenance") return openMaintenance(), true;
  if (act === "setup-tasks") return flowSuggested(), true;
  if (act === "new-task") return flowTask(null, null, a.dataset.id), true;
  if (act === "edit-task") return flowTask(a.dataset.id), true;
  if (act === "task-done") return quickDone(a.dataset.id), true;
  if (act === "delete-task") return deleteTaskById(a.dataset.id), true;
  if (act === "quick-done") return quickDone(a.dataset.id), true;
  if (act === "edit-log") return editLog(a.dataset.id), true;
  if (act === "del-log") return delLog(a.dataset.id), true;
  return false;
}

async function delLog(id) {
  if (!confirm("Delete this log entry?")) return;
  try {
    await db.deleteLog(id);
    st().logs = st().logs.filter((l) => l.id !== id);
    C.render();
    C.toast("Entry deleted");
  } catch (e) { C.toast(e.message || "Could not delete", true); }
}

async function quickDone(id) {
  const task = st().tasks.find((x) => x.id === id);
  if (!task) return;
  if (task.category === "testing") { C.openTest(); return; }
  try {
    const rows = await db.addLogs([{ tank_id: task.tank_id, task_id: task.id, task_name: task.name, category: task.category, done_at: new Date().toISOString() }]);
    st().logs.push(...rows);
    const fresh = await syncBadges();
    C.render();
    C.toast(fresh.length ? `Logged. New badge: ${fresh[fresh.length - 1].label}` : `Logged: ${task.name}`);
  } catch (e) { C.toast(e.message || "Could not log", true); }
}

/* ------------------------------------------------------------ Maintenance */
function openMaintenance() {
  const t = tank();
  if (!t) { C.toast("Add a tank first", true); return; }
  const all = tankTasks(t.id).filter((x) => x.is_active);
  if (!all.length) { flowSuggested(true); return; }
  const tasks = all.filter((x) => x.category !== "testing"); // water tests are logged by the test screen
  const h = health(t.id);
  const stateOf = {}; h.items.forEach((x) => (stateOf[x.task.id] = x.st));
  const data = { picked: new Set(tasks.filter((x) => ["overdue", "due"].includes(stateOf[x.id]?.kind)).map((x) => x.id)), when: DT.localInputValue(), amount: "", notes: "", before: h.overall, dayFiles: [], itemFiles: {} };
  const sorted = tasks.slice().sort((a, b) => (stateOf[a.id]?.dueAt || 0) - (stateOf[b.id]?.dueAt || 0));
  const testDue = h.items.find((x) => x.task.category === "testing" && x.st.kind !== "ok");

  const steps = [
    { html: (d) => `<h2>Maintenance</h2>
      <button class="bigbtn b-olive testbtn" data-wtest>Test water<small>${testDue ? "Due now - read a strip from a photo" : "Read a strip from a photo"}</small>${C.ICON.flask}</button>
      <div class="section-title" style="margin-top:26px">Or log what you did</div>
      ${sorted.length ? `<div class="choices one">${sorted.map((x) => { const s = stateOf[x.id]; return `<button class="choice ${d.picked.has(x.id) ? "sel" : ""}" data-v="${x.id}">${esc(x.name)}<small>${s ? whenText(s) : "Log any time"}</small></button>`; }).join("")}</div>` : `<div class="card empty">No other tasks yet.</div>`}
      <button class="btn ghost addtask" data-newtask>+ New task</button>`,
      bind: (r, d) => {
        r.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => { const id = b.dataset.v; d.picked.has(id) ? d.picked.delete(id) : d.picked.add(id); b.classList.toggle("sel"); }));
        r.querySelector("[data-wtest]").onclick = () => { r.remove(); document.body.style.overflow = ""; C.openTest(); };
        r.querySelector("[data-newtask]").onclick = () => { r.remove(); document.body.style.overflow = ""; flowTask(null, openMaintenance); };
      },
      validate: (d) => (d.picked.size ? null : "Pick at least one task, or tap Test water") },
    { html: (d) => {
        const water = sorted.some((x) => d.picked.has(x.id) && x.category === "water");
        const picked = sorted.filter((x) => d.picked.has(x.id));
        const cnt = (n) => (n ? `${n} photo${n === 1 ? "" : "s"} - change` : "Add photos");
        return `<h2>A few details</h2><p class="lead">All optional.</p>
        ${water ? `<div class="field"><label>Water changed (%)</label><input class="input" id="m-amt" type="number" inputmode="decimal" min="0" max="100" placeholder="25" value="${esc(d.amount)}"></div>` : ""}
        <div class="field"><label>When</label>${DT.dateTimeField("m-when", d.when, C.todayISO())}</div>
        <div class="field"><label>Notes for the day</label><textarea class="textarea" id="m-notes" placeholder="Anything worth remembering">${esc(d.notes)}</textarea></div>
        <div class="field"><label>Photos of the tank after maintenance</label><button class="btn ghost" data-pickday>${cnt(d.dayFiles.length)}</button></div>
        <div class="field"><label>Photos for each item</label>${picked.map((x) => `<div class="pickrow"><span>${esc(x.name)}</span><button class="btn ghost sm" data-pickitem="${x.id}">${cnt((d.itemFiles[x.id] || []).length)}</button></div>`).join("")}</div>`;
      },
      bind: (r, d, c) => {
        const grab = () => { d.amount = C.val(r, "m-amt"); d.when = DT.readDateTime(r, "m-when") || d.when; d.notes = C.val(r, "m-notes"); };
        r.querySelector("[data-pickday]").onclick = async () => { grab(); const f = await MD.pickFiles(); if (f.length) d.dayFiles = f; c.redraw(); };
        r.querySelectorAll("[data-pickitem]").forEach((b) => (b.onclick = async () => { grab(); const f = await MD.pickFiles(); if (f.length) d.itemFiles[b.dataset.pickitem] = f; c.redraw(); }));
      },
      collect: (r, d) => { d.amount = C.val(r, "m-amt"); d.when = DT.readDateTime(r, "m-when") || d.when; d.notes = C.val(r, "m-notes"); } },
    { nextLabel: "Log it", html: (d) => `<h2>Log these?</h2><p class="lead">Check, then save.</p><div class="review">
      ${sorted.filter((x) => d.picked.has(x.id)).map((x) => `<div class="r"><span>${esc(x.name)}</span><span>${x.category === "water" && d.amount ? esc(d.amount) + "%" : "done"}</span></div>`).join("")}
      <div class="r"><span>When</span><span>${DT.fmtDateTime(d.when)}</span></div></div>` },
  ];

  C.runFlow({
    steps, data,
    save: async (d) => {
      const when = new Date(d.when || Date.now());
      const iso = (isNaN(when) ? new Date() : when).toISOString();
      const rows = sorted.filter((x) => d.picked.has(x.id)).map((x) => ({
        tank_id: t.id, task_id: x.id, task_name: x.name, category: x.category, done_at: iso,
        amount_pct: x.category === "water" && d.amount !== "" ? Number(d.amount) : null, notes: d.notes.trim() || null,
      }));
      const saved = await db.addLogs(rows);
      st().logs.push(...saved);
      const day = MD.dayOf(iso);
      let photoFail = false;
      try {
        if (d.dayFiles.length) await MD.addAttachments({ tank_id: t.id, day }, d.dayFiles);
        for (const l of saved) { const fl = d.itemFiles[l.task_id]; if (fl?.length) await MD.addAttachments({ tank_id: t.id, day, log_id: l.id }, fl); }
      } catch (e) { photoFail = true; }
      TL.openDay(t.id, day);
      const fresh = await syncBadges();
      C.render();
      const fl = saved.find((l) => l.category === "filter" || st().equipment.find((e) => e.id === tankTasks(t.id).find((x) => x.id === l.task_id)?.equipment_id)?.kind === "filter");
      const hasFilter = st().equipment.some((e) => e.tank_id === t.id && e.kind === "filter");
      return { n: saved.length, fresh, after: health(t.id).overall, streak: streakFor(t.id).current, filterLog: hasFilter ? fl : null, day, photoFail };
    },
    done: (root, res, close) => {
      const delta = res.after != null && data.before != null ? res.after - data.before : null;
      const badgeHtml = res.fresh.length ? `<div class="newgems">${res.fresh.map((b) => `<div class="gembox">${gem(b.color, b.level, true, 64)}<small>${esc(b.label)}</small></div>`).join("")}</div>` : "";
      C.doneScreen(root, `Logged ${res.n} task${res.n === 1 ? "" : "s"}`,
        `${res.after != null ? `Tank health is ${res.after}${delta ? ` (${delta > 0 ? "+" : ""}${delta})` : ""}. ` : ""}${res.streak ? `Clean-day streak: ${res.streak}.` : ""}${badgeHtml}`,
        [...(res.filterLog ? [{ label: "Record basket changes", cls: "secondary", fn: () => { close(); F.openService(null, { tankId: t.id, logId: res.filterLog.id, day: res.day }); } }] : []), { label: "Done", fn: close }, { label: "See the log", cls: "ghost", fn: () => { close(); location.hash = "#/log"; } }]);
    },
  });
}

/* --------------------------------------------------------- starter tasks */
function flowSuggested(thenLog) {
  const t = tank();
  if (!t) { C.toast("Add a tank first", true); return; }
  const have = new Set(tankTasks(t.id).map((x) => x.name.toLowerCase()));
  const options = T.SUGGESTED.filter((x) => !have.has(x.name.toLowerCase()));
  if (!options.length) { C.toast("All the suggested tasks are already set up"); return; }
  const data = { picked: new Set(options.filter((x) => x.pre).map((x) => x.name)) };
  C.runFlow({
    data,
    steps: [{ nextLabel: "Add tasks", html: (d) => `<h2>Set up your routine</h2><p class="lead">Pick the tasks you want for ${esc(t.name)}. You can change the timing or add your own later.</p>
      <div class="choices one">${options.map((x) => `<button class="choice ${d.picked.has(x.name) ? "sel" : ""}" data-v="${esc(x.name)}">${esc(x.name)}<small>${T.CATS[x.category].label} - every ${x.interval_days} days after the last time</small></button>`).join("")}</div>`,
      bind: (r, d) => r.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.v; d.picked.has(k) ? d.picked.delete(k) : d.picked.add(k); b.classList.toggle("sel"); })),
      validate: (d) => (d.picked.size ? null : "Pick at least one") }],
    save: async (d) => {
      const rows = options.filter((x) => d.picked.has(x.name)).map((x) => ({ tank_id: t.id, name: x.name, category: x.category, schedule_type: "since_last", interval_days: x.interval_days, remind: true }));
      const saved = await db.addTasks(rows);
      st().tasks.push(...saved);
      C.render();
      return saved;
    },
    done: (root, saved, close) => C.doneScreen(root, `${saved.length} task${saved.length === 1 ? "" : "s"} added`, "Your rings will fill as you log them. Each one is due after its interval counts down from today.",
      [{ label: thenLog ? "Log something now" : "Done", fn: () => { close(); if (thenLog) openMaintenance(); } }, ...(thenLog ? [{ label: "Close", cls: "ghost", fn: close }] : [])]),
  });
}

/* ------------------------------------------------------------ task editor */
function flowTask(id, after, tankId) {
  const t = tankId ? st().tanks.find((x) => x.id === tankId) : tank();
  const existing = id ? st().tasks.find((x) => x.id === id) : null;
  if (!t && !existing) { C.toast("Add a tank first", true); return; }
  const d = existing ? {
    name: existing.name, category: existing.category, type: existing.schedule_type, days: existing.interval_days || 7,
    every: existing.repeat_every || 1, unit: existing.repeat_unit || "week", weekdays: [...(existing.weekdays || [])],
    anchor: existing.anchor_date || C.todayISO(), time: (existing.time_of_day || "09:00").slice(0, 5), remind: existing.remind, equipment_id: existing.equipment_id || "",
  } : { name: "", category: "water", type: "since_last", days: 7, every: 1, unit: "week", weekdays: [], anchor: C.todayISO(), time: "09:00", remind: true, equipment_id: "" };

  const collectSched = (r, x) => {
    if (x.type === "since_last") x.days = Math.max(1, parseInt(C.val(r, "t-days"), 10) || 7);
    if (x.type === "repeat") {
      x.every = Math.max(1, parseInt(C.val(r, "t-every"), 10) || 1);
      x.unit = C.val(r, "t-unit") || x.unit;
      x.anchor = C.val(r, "t-anchor") || x.anchor;
    }
    if (x.type !== "none") { x.time = DT.readTimeField(r, "t-time") || x.time; const rm = r.querySelector("#t-remind"); if (rm) x.remind = rm.checked; }
  };

  const steps = [
    { html: (x) => `<h2>${existing ? "Edit task" : "New task"}</h2><p class="lead">What is it, and what kind of care is it?</p>
      <div class="field"><label>Name</label><input class="input" id="t-name" placeholder="Water change 25%" value="${esc(x.name)}"></div>
      <div class="field"><label>Category</label>${C.choiceHtml(T.CAT_KEYS.map((k) => [k, T.CATS[k].label, T.CATS[k].hint]), x.category)}</div>
      ${(st().equipment.filter((e) => e.tank_id === (existing ? existing.tank_id : t.id))).length ? `<div class="field"><label>Related equipment (optional)</label><select class="select" id="t-eq"><option value="">None</option>${st().equipment.filter((e) => e.tank_id === (existing ? existing.tank_id : t.id)).map((e) => `<option value="${e.id}" ${x.equipment_id === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select></div>` : ""}`,
      bind: (r, x) => C.bindChoices(r, (v) => (x.category = v)),
      collect: (r, x) => { x.name = C.val(r, "t-name"); x.equipment_id = C.val(r, "t-eq"); }, validate: (x) => (x.name.trim() ? null : "Give the task a name") },
    { html: (x) => `<h2>How should it repeat?</h2><p class="lead">This drives the reminders and your tank health.</p>${C.choiceHtml([
        ["since_last", "Days after last done", "For example 7 days after the last water change"],
        ["repeat", "On a schedule", "For example every Saturday morning"],
        ["none", "No schedule", "I will just log it when I do it"]], x.type)}`,
      bind: (r, x, c) => C.bindChoices(r, (v) => { x.type = v; setTimeout(c.next, 160); }) },
    { html: (x) => {
        if (x.type === "none") return `<h2>No schedule</h2><p class="lead">It will not count toward your rings or send reminders. You can still log it from Maintenance any time.</p>`;
        const timeBlock = `<div class="field"><label>Time of day</label>${DT.timeField("t-time", x.time)}</div>
          <div class="field"><label class="check"><input type="checkbox" id="t-remind" ${x.remind ? "checked" : ""}> Remind me</label></div>`;
        if (x.type === "since_last") return `<h2>How many days?</h2><p class="lead">It is due this many days after you last did it.</p>
          <div class="field"><input class="input" id="t-days" type="number" inputmode="numeric" min="1" value="${esc(x.days)}"></div>
          <div class="chips">${[3, 7, 14, 28, 90].map((n) => `<button class="chipbtn" data-n="${n}">${n}</button>`).join("")}</div>${timeBlock}`;
        return `<h2>Pick the schedule</h2><p class="lead">Repeats from the start date.</p>
          <div class="grid2"><div class="field"><label>Every</label><input class="input" id="t-every" type="number" inputmode="numeric" min="1" value="${esc(x.every)}"></div>
          <div class="field"><label>Unit</label><select class="select" id="t-unit">${[["day", "day(s)"], ["week", "week(s)"], ["month", "month(s)"]].map(([v, l]) => `<option value="${v}" ${x.unit === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
          ${x.unit === "week" ? `<div class="field"><label>On</label><div class="chips">${WD.map((l, i) => `<button class="chipbtn ${x.weekdays.includes(i) ? "sel" : ""}" data-wd="${i}" aria-label="${WDN[i]}">${l}</button>`).join("")}</div></div>` : ""}
          <div class="field"><label>Starts</label><input class="input" id="t-anchor" type="date" value="${esc(x.anchor)}"></div>${timeBlock}`;
      },
      bind: (r, x, c) => {
        r.querySelectorAll("[data-n]").forEach((b) => (b.onclick = () => { r.querySelector("#t-days").value = b.dataset.n; }));
        r.querySelectorAll("[data-wd]").forEach((b) => (b.onclick = () => { const i = +b.dataset.wd; x.weekdays = x.weekdays.includes(i) ? x.weekdays.filter((n) => n !== i) : [...x.weekdays, i].sort(); b.classList.toggle("sel"); }));
        const u = r.querySelector("#t-unit");
        if (u) u.onchange = () => { collectSched(r, x); c.redraw(); };
      },
      collect: collectSched },
    { nextLabel: existing ? "Save changes" : "Save task", html: (x) => `<h2>Looks good?</h2><div class="review">
        <div class="r"><span>Task</span><span>${esc(x.name)}</span></div><div class="r"><span>Category</span><span>${T.CATS[x.category].label}</span></div>
        <div class="r"><span>Schedule</span><span>${esc(scheduleText(rowOf(x)))}</span></div>
        ${x.type !== "none" ? `<div class="r"><span>Reminder</span><span>${x.remind ? "On" : "Off"}</span></div>` : ""}</div>
        ${existing ? `<div class="section-title">Danger zone</div><button class="btn danger" data-del>Delete this task</button><p class="hint">Past log entries are kept.</p>` : ""}`,
      bind: (r, x, c) => { const b = r.querySelector("[data-del]"); if (b) b.onclick = async () => {
        if (!confirm(`Delete "${existing.name}"? Past log entries are kept.`)) return;
        try { await db.deleteTask(existing.id); st().tasks = st().tasks.filter((y) => y.id !== existing.id); r.remove(); document.body.style.overflow = ""; C.render(); C.toast("Task deleted"); }
        catch (e) { C.toast(e.message || "Could not delete", true); } }; } },
  ];

  function rowOf(x) {
    const base = { name: x.name.trim(), category: x.category, schedule_type: x.type, remind: x.type === "none" ? false : x.remind,
      interval_days: null, repeat_every: 1, repeat_unit: null, weekdays: null, anchor_date: null, time_of_day: null, equipment_id: x.equipment_id || null };
    if (x.type === "since_last") Object.assign(base, { interval_days: x.days, time_of_day: x.time || null });
    if (x.type === "repeat") {
      const wd = x.unit === "week" ? (x.weekdays.length ? x.weekdays : [new Date(x.anchor + "T00:00:00").getDay()]) : null;
      Object.assign(base, { repeat_every: x.every, repeat_unit: x.unit, weekdays: wd, anchor_date: x.anchor, time_of_day: x.time || null });
    }
    return base;
  }

  C.runFlow({
    steps, data: d,
    save: async (x) => {
      const row = rowOf(x);
      let saved;
      if (existing) { saved = await db.updateTask(existing.id, row); st().tasks = st().tasks.map((y) => (y.id === saved.id ? saved : y)); }
      else { saved = await db.addTask({ ...row, tank_id: t.id }); st().tasks.push(saved); }
      C.render();
      return saved;
    },
    done: (root, saved, close) => C.doneScreen(root, existing ? "Task updated" : "Task added", `${esc(saved.name)}: ${esc(scheduleText(saved))}.`,
      [{ label: "Done", fn: () => { close(); if (after) after(); } }, ...(existing ? [] : [{ label: "Add another", cls: "ghost", fn: () => { close(); flowTask(null, after); } }])]),
  });
}

/* ------------------------------------------------------------ edit a log entry */
function editLog(id) {
  const l = st().logs.find((x) => x.id === id);
  if (!l) return;
  const tasks = tankTasks(l.tank_id).filter((x) => x.category !== "testing" || x.id === l.task_id);
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">Edit entry</h2></div><div class="body">
    <div class="field"><label>Task</label><select class="select" id="e-task">${l.task_id && tasks.find((x) => x.id === l.task_id) ? "" : `<option value="">${esc(l.task_name)} (task removed)</option>`}${tasks.map((x) => `<option value="${x.id}" ${x.id === l.task_id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
    <div class="field"><label>When</label>${DT.dateTimeField("e-when", DT.toLocalValue(l.done_at), C.todayISO())}</div>
    <div class="field"><label>Water changed (%) - for water changes</label><input class="input" id="e-amt" type="number" inputmode="decimal" min="0" max="100" value="${esc(l.amount_pct ?? "")}"></div>
    <div class="field"><label>Notes</label><textarea class="textarea" id="e-notes">${esc(l.notes || "")}</textarea></div>
    <button class="btn danger" id="e-del" style="margin-top:6px">Delete this entry</button></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="e-save">Save changes</button></div>`;
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#e-save").onclick = async (ev) => {
    const r = s.root;
    const task = st().tasks.find((x) => x.id === C.val(r, "e-task"));
    const when = new Date(DT.readDateTime(r, "e-when") || DT.toLocalValue(l.done_at));
    const amt = C.val(r, "e-amt");
    ev.target.disabled = true;
    try {
      const row = { done_at: when.toISOString(), amount_pct: amt === "" ? null : Number(amt), notes: C.val(r, "e-notes").trim() || null };
      if (task) Object.assign(row, { task_id: task.id, task_name: task.name, category: task.category });
      const up = await db.updateLog(l.id, row);
      st().logs = st().logs.map((x) => (x.id === l.id ? up : x));
      await syncBadges();
      s.close(); C.render(); C.toast("Saved");
    } catch (e) { C.toast(e.message || "Could not save", true); ev.target.disabled = false; }
  };
  s.root.querySelector("#e-del").onclick = async () => {
    if (!confirm("Delete this log entry?")) return;
    try { await db.deleteLog(l.id); st().logs = st().logs.filter((x) => x.id !== l.id); s.close(); C.render(); C.toast("Entry deleted"); }
    catch (e) { C.toast(e.message || "Could not delete", true); }
  };
}

/* ------------------------------------------------------------ linked pages */
export function pageTask(id) {
  const x = st().tasks.find((y) => y.id === id);
  if (!x) return `<a class="back" href="#/tasks">&larr; Tasks</a><div class="pad"><div class="card empty" style="margin-top:12px">That task was not found.</div></div>`;
  const tk = st().tanks.find((t) => t.id === x.tank_id);
  const eq = x.equipment_id && st().equipment.find((e) => e.id === x.equipment_id);
  const it = health(x.tank_id).items.find((i) => i.task.id === x.id);
  const logs = tankLogs(x.tank_id).filter((l) => l.task_id === x.id).sort((a, b) => new Date(b.done_at) - new Date(a.done_at)).slice(0, 30);
  const last = it?.st.last ? `${DT.fmtDay(it.st.last)}, ${DT.fmtTime(it.st.last)}` : "Never";
  const stat = (k, v) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  return `<a class="back" href="#/tasks">&larr; Tasks</a>
  <div class="pagehead"><div><h1>${esc(x.name)}</h1><div class="sub">${esc(T.CATS[x.category]?.label || "")}</div></div><button class="btn secondary" data-act="edit-task" data-id="${x.id}">Edit</button></div>
  <div class="pad"><div class="card" style="margin-top:10px"><div class="stats">
    ${stat("Schedule", esc(scheduleText(x)))}${stat("Status", it ? esc(whenText(it.st)) : "Not scheduled")}${stat("Last done", esc(last))}${stat("Reminder", x.remind && x.schedule_type !== "none" ? "On" : "Off")}</div></div>
  <div class="section-title">Belongs to</div><div class="list">
    ${tk ? `<a class="item" href="#/tanks/${tk.id}"><span class="dot"></span><div>${esc(tk.name)}<div class="sub">Tank</div></div><span class="end">&rsaquo;</span></a>` : ""}
    ${eq ? `<a class="item" href="#/equip/${eq.id}"><span class="dot" style="background:var(--orchid)"></span><div>${esc(eq.name)}<div class="sub">Related equipment</div></div><span class="end">&rsaquo;</span></a>` : ""}</div>
  <div style="margin-top:16px"><button class="btn primary" data-act="task-done" data-id="${x.id}">${x.category === "testing" ? "Test water now" : "Mark done now"}</button></div>
  <div class="section-title">History</div>${logs.length ? `<div class="list">${logs.map(logRow).join("")}</div>` : `<div class="card empty">Not logged yet.</div>`}
  <div class="section-title">Danger zone</div><button class="btn danger" data-act="delete-task" data-id="${x.id}">Delete this task</button></div>`;
}

// Tasks and recent log, shown on a tank's page.
export function tankSection(t) {
  const h = health(t.id);
  const stOf = (id) => h.items.find((i) => i.task.id === id)?.st;
  const tasks = tankTasks(t.id);
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Tasks</span><button class="btn secondary sm" data-act="new-task" data-id="${t.id}">Add</button></div>
  ${tasks.length ? `<div class="list">${tasks.map((x) => { const s2 = stOf(x.id); return `<a class="item" href="#/tasks/${x.id}">${catDot(x.category)}<div>${esc(x.name)}<div class="sub">${esc(scheduleText(x))}</div></div><span class="end ${s2?.kind === "overdue" ? "over" : ""}">${s2 ? whenText(s2) : ""}</span></a>`; }).join("")}</div>` : `<div class="card empty">No tasks for this tank yet.</div>`}`;
}

export async function deleteTaskById(id) {
  const x = st().tasks.find((y) => y.id === id);
  if (!x || !confirm(`Delete "${x.name}"? Past log entries are kept.`)) return;
  try { await db.deleteTask(id); st().tasks = st().tasks.filter((y) => y.id !== id); location.hash = "#/tasks"; C.render(); C.toast("Task deleted"); }
  catch (e) { C.toast(e.message || "Could not delete", true); }
}
