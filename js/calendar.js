// Calendar: past logs and water tests, plus tasks coming due.
import * as T from "./tasks.js";
import * as DT from "./dt.js";

let C = null, M = null;
export function init(ctx, maint) { C = ctx; M = maint; }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n) => String(n).padStart(2, "0");
const dkey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const fromKey = (k) => new Date(k + "T00:00:00");

const view = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: null };

export function tabsHtml(on) {
  return `<div class="tabs"><a href="#/log" class="${on === "list" ? "on" : ""}">List</a><a href="#/log/calendar" class="${on === "cal" ? "on" : ""}">Calendar</a></div>`;
}

// Everything that happens in the visible grid, bucketed by day.
function bucket(tank, from, to) {
  const st = C.state, days = {};
  const at = (k) => (days[k] ||= { logs: [], tests: [], due: [] });
  for (const l of st.logs) if (l.tank_id === tank.id) { const k = dkey(l.done_at); if (k >= dkey(from) && k <= dkey(to)) at(k).logs.push(l); }
  for (const x of st.tests) if (x.tank_id === tank.id) { const k = dkey(x.tested_at); if (k >= dkey(from) && k <= dkey(to)) at(k).tests.push(x); }
  const done = T.groupDone(st.logs.filter((l) => l.tank_id === tank.id));
  for (const t of st.tasks) {
    if (t.tank_id !== tank.id) continue;
    for (const o of T.calendarDue(t, done[t.id] || [], from, to)) at(dkey(o.at)).due.push({ task: t, overdue: o.overdue });
  }
  return days;
}

export function pageCalendar() {
  const t = C.activeTank();
  const head = `<div class="pagehead"><div><h1>Log</h1><div class="sub">${t ? C.esc(t.name) : "No tank yet"}</div></div></div><div class="pad">${tabsHtml("cal")}`;
  if (!t) return head + `<div class="card empty">Add a tank to see its calendar.</div></div>`;

  const first = new Date(view.y, view.m, 1);
  const gridStart = new Date(first); gridStart.setDate(1 - first.getDay());
  const gridEnd = new Date(gridStart); gridEnd.setDate(gridStart.getDate() + 41);
  const days = bucket(t, gridStart, gridEnd);
  const todayK = dkey(new Date());
  if (!view.sel || fromKey(view.sel).getMonth() !== view.m || fromKey(view.sel).getFullYear() !== view.y) view.sel = (new Date().getMonth() === view.m && new Date().getFullYear() === view.y) ? todayK : dkey(first);

  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart); d.setDate(gridStart.getDate() + i);
    const k = dkey(d), b = days[k];
    const inMonth = d.getMonth() === view.m;
    const cats = (arr) => [...new Set(arr)].slice(0, 3);
    const fills = b ? cats(b.logs.map((l) => l.category)).map((c) => `<i class="cd f" style="background:${T.CATS[c]?.color || "#C9B7DA"}"></i>`).join("") : "";
    const rings = b ? cats(b.due.map((x) => x.task.category)).map((c) => `<i class="cd r" style="border-color:${T.CATS[c]?.color || "#C9B7DA"}"></i>`).join("") : "";
    const test = b && b.tests.length ? `<i class="cd t"></i>` : "";
    cells += `<button class="cal-cell ${inMonth ? "" : "out"} ${k === todayK ? "today" : ""} ${k === view.sel ? "sel" : ""}" data-act="cal-day" data-d="${k}" aria-label="${DT.fmtDay(d)}"><span>${d.getDate()}</span><span class="cds">${fills}${rings}${test}</span></button>`;
  }

  const nav = `<div class="cal-nav"><button class="btn ghost" data-act="cal-prev" aria-label="Previous month">&#8249;</button><div class="cal-title">${MONTHS[view.m]} ${view.y}</div><button class="btn ghost" data-act="cal-next" aria-label="Next month">&#8250;</button></div>
    <div class="cal-sub"><button class="btn ghost" data-act="cal-today" style="min-height:36px;padding:6px 14px;font-size:13px">Today</button></div>`;
  const dow = ["S", "M", "T", "W", "T", "F", "S"].map((x) => `<span>${x}</span>`).join("");
  const key = `<div class="cal-key"><span><i class="cd f" style="background:#C9B7DA"></i>Done</span><span><i class="cd r" style="border-color:#C9B7DA"></i>Due</span><span><i class="cd t"></i>Water test</span></div>`;
  return head + `<div class="card cal">${nav}<div class="cal-dow">${dow}</div><div class="cal-grid">${cells}</div></div>${key}${dayDetail(t, days[view.sel] || { logs: [], tests: [], due: [] }, view.sel)}</div>`;
}

function dayDetail(t, b, k) {
  const d = fromKey(k), todayK = dkey(new Date()), esc = C.esc;
  let out = `<div class="section-title">${k === todayK ? "Today - " : ""}${DT.fmtDay(d)}</div>`;
  if (!b.logs.length && !b.tests.length && !b.due.length) return out + `<div class="card empty">${k > todayK ? "Nothing scheduled." : "Nothing recorded."}</div>`;
  if (b.due.length) {
    out += `<div class="list">${b.due.map(({ task, overdue }) => `<div class="item"><a class="rowlink" href="#/tasks/${task.id}" style="display:flex;align-items:center;gap:12px;flex:1;text-decoration:none;color:inherit">${M.catDot(task.category)}<div>${esc(task.name)}<div class="sub ${overdue ? "over" : ""}">${overdue ? "Overdue" : "Due"}${task.time_of_day ? " - " + DT.fmtClock(task.time_of_day) : ""}</div></div></a>${k <= todayK ? `<button class="btn secondary done-btn" data-act="quick-done" data-id="${task.id}">Done</button>` : ""}</div>`).join("")}</div>`;
  }
  if (b.tests.length) {
    out += `<div class="section-title" style="margin-top:14px">Water tests</div><div class="list">${b.tests.map((x) => { const n = C.state.testValues.filter((v) => v.test_id === x.id).length; return `<button class="item" style="text-align:left;width:100%" data-act="edit-test" data-id="${x.id}"><span class="dot" style="background:#C2D65A"></span><div>Water test<div class="sub">${DT.fmtTime(x.tested_at)} - ${n} reading${n === 1 ? "" : "s"}</div></div><span class="end">${C.ICON.edit}</span></button>`; }).join("")}</div>`;
  }
  if (b.logs.length) {
    out += `<div class="section-title" style="margin-top:14px">Done</div><div class="list">${b.logs.slice().sort((a, c) => new Date(a.done_at) - new Date(c.done_at)).map((l) => M.logRow(l)).join("")}</div>`;
  }
  return out;
}

export async function onAct(act, a) {
  if (act === "cal-day") { view.sel = a.dataset.d; C.render(); return true; }
  if (act === "cal-prev" || act === "cal-next") {
    const d = new Date(view.y, view.m + (act === "cal-next" ? 1 : -1), 1);
    view.y = d.getFullYear(); view.m = d.getMonth(); view.sel = null; C.render(); return true;
  }
  if (act === "cal-today") { const n = new Date(); view.y = n.getFullYear(); view.m = n.getMonth(); view.sel = dkey(n); C.render(); return true; }
  return false;
}
