// Pure logic: schedules, due dates, health scores, clean-day streaks and badges. No page code in here.

export const DAY = 86400000;

export const CATS = {
  water: { label: "Water changes", color: "#A86BE0", weight: 0.3, hint: "Partial water changes" },
  testing: { label: "Testing", color: "#C2D65A", weight: 0.25, hint: "Water tests and readings" },
  filter: { label: "Filter care", color: "#D4825C", weight: 0.25, hint: "Rinsing and replacing filter media" },
  care: { label: "Plants and upkeep", color: "#E394CF", weight: 0.2, hint: "Trimming, glass, fertiliser, checks" },
};
export const PALETTE = ["#A86BE0", "#C2D65A", "#D4825C", "#E394CF", "#E0C48A", "#5FC2B0", "#7FB2E5", "#E8707F"];
const DEFAULT_COLORS = { water: "#A86BE0", testing: "#C2D65A", filter: "#D4825C", care: "#E394CF" };
export function setColors(map) { for (const k of Object.keys(DEFAULT_COLORS)) CATS[k].color = (map && map[k]) || DEFAULT_COLORS[k]; }
export const CAT_KEYS = ["water", "testing", "filter", "care"];

export const SUGGESTED = [
  { name: "Water change 25%", category: "water", interval_days: 7, pre: true },
  { name: "Test water", category: "testing", interval_days: 7, pre: true },
  { name: "Rinse filter media", category: "filter", interval_days: 28, pre: true },
  { name: "Trim plants", category: "care", interval_days: 14, pre: true },
  { name: "Replace filter cartridge", category: "filter", interval_days: 90 },
  { name: "Clean the glass", category: "care", interval_days: 7 },
  { name: "Dose fertiliser", category: "care", interval_days: 3 },
  { name: "Check heater and thermometer", category: "care", interval_days: 7 },
];

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / DAY); // b - a in calendar days

function parseTime(t) {
  const [h, m] = (t || "09:00").split(":").map((n) => parseInt(n, 10));
  return [h || 0, m || 0];
}
function atTime(date, t) {
  const [h, m] = parseTime(t);
  const x = startOfDay(date); x.setHours(h, m, 0, 0); return x;
}
const anchorOf = (t) => startOfDay(t.anchor_date ? new Date(t.anchor_date + "T00:00:00") : new Date(t.created_at));

// Roughly how many days one cycle of the task lasts.
export function intervalDaysOf(t) {
  if (t.schedule_type === "since_last") return Math.max(1, t.interval_days || 7);
  if (t.schedule_type === "repeat") {
    const e = t.repeat_every || 1;
    if (t.repeat_unit === "day") return e;
    if (t.repeat_unit === "month") return 30 * e;
    const n = (t.weekdays && t.weekdays.length) || 1;
    return Math.max(1, (7 * e) / n);
  }
  return null;
}

function isOccurrenceDay(t, d) {
  const a = anchorOf(t);
  const day = startOfDay(d);
  if (day < a) return false;
  const e = t.repeat_every || 1;
  if (t.repeat_unit === "day") return daysBetween(a, day) % e === 0;
  if (t.repeat_unit === "week") {
    const wd = t.weekdays && t.weekdays.length ? t.weekdays : [a.getDay()];
    if (!wd.includes(day.getDay())) return false;
    const aw = new Date(a); aw.setDate(a.getDate() - a.getDay());
    const dw = new Date(day); dw.setDate(day.getDate() - day.getDay());
    return (daysBetween(aw, dw) / 7) % e === 0;
  }
  if (t.repeat_unit === "month") {
    const months = (day.getFullYear() - a.getFullYear()) * 12 + day.getMonth() - a.getMonth();
    if (months % e !== 0) return false;
    const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
    return day.getDate() === Math.min(a.getDate(), last);
  }
  return false;
}

// Latest scheduled occurrence at or before asOf, and the first one after.
export function occurrences(t, asOf) {
  let prev = null, next = null;
  for (let i = 0; i < 800 && !prev; i++) {
    const d = new Date(asOf); d.setDate(d.getDate() - i);
    if (isOccurrenceDay(t, d)) { const o = atTime(d, t.time_of_day); if (o <= asOf) prev = o; }
  }
  for (let i = 0; i < 800 && !next; i++) {
    const d = new Date(asOf); d.setDate(d.getDate() + i);
    if (isOccurrenceDay(t, d)) { const o = atTime(d, t.time_of_day); if (o > asOf) next = o; }
  }
  return { prev, next };
}

// doneMs: ascending array of completion times (ms) for this task.
export function taskState(t, doneMs, asOf = new Date()) {
  if (!t.is_active || t.schedule_type === "none") return { kind: "none" };
  const created = new Date(t.created_at);
  if (created > asOf) return { kind: "none" };
  const asOfMs = +asOf;
  let last = null;
  for (const m of doneMs) if (m <= asOfMs) last = m; else break;
  const iv = intervalDaysOf(t);
  let dueAt;
  if (t.schedule_type === "since_last") {
    const base = last ?? +created;
    dueAt = new Date(base + iv * DAY);
    if (t.time_of_day) dueAt = atTime(dueAt, t.time_of_day);
  } else {
    const { prev, next } = occurrences(t, asOf);
    const window = Math.min((iv * DAY) / 2, 3 * DAY);
    if (prev && prev >= created && (last == null || last < +prev - window)) dueAt = prev;
    else dueAt = next || new Date(asOfMs + iv * DAY);
  }
  const dd = daysBetween(dueAt, asOf); // >0 overdue, 0 due today, <0 upcoming
  const overDays = Math.max(0, (asOfMs - +dueAt) / DAY);
  const score = Math.max(0, Math.min(100, Math.round(100 - (100 * overDays) / (1.5 * iv))));
  const kind = dd > 0 ? "overdue" : dd === 0 ? "due" : "ok";
  return { kind, dd, dueAt, last, iv, score };
}

// A repeating occurrence counts as already handled if the task was done shortly before it.
function satisfied(t, doneMs, occ) {
  const iv = intervalDaysOf(t) || 7;
  const window = Math.min((iv * DAY) / 2, 3 * DAY);
  return doneMs.some((m) => m <= +occ && m >= +occ - window);
}

// When to notify for a task. since_last: on the due day and the next two days. repeat: each occurrence in the coming days.
export function reminderTimes(t, doneMs, now = new Date(), defTime = "09:00", horizonDays = 14) {
  if (!t.is_active || !t.remind || t.schedule_type === "none") return [];
  const time = t.time_of_day || defTime;
  const out = [];
  if (t.schedule_type === "since_last") {
    const s = taskState(t, doneMs, now);
    if (s.kind === "none") return [];
    const base = atTime(s.dueAt, time);
    for (let k = 0; k < 3; k++) { const at = new Date(base); at.setDate(at.getDate() + k); if (at > now) out.push({ at, kind: k ? "nag" : "due" }); }
  } else {
    for (let i = 0; i <= horizonDays; i++) {
      const d = new Date(now); d.setDate(d.getDate() + i);
      if (!isOccurrenceDay(t, d)) continue;
      const at = atTime(d, time);
      if (at > now && at >= new Date(t.created_at) && !satisfied(t, doneMs, at)) out.push({ at, kind: "due" });
    }
  }
  return out;
}

// Dates a task shows on the calendar between from and to (inclusive days). Overdue tasks sit on today.
export function calendarDue(t, doneMs, from, to, now = new Date()) {
  if (!t.is_active || t.schedule_type === "none") return [];
  const out = [];
  const lo = startOfDay(from), hi = endOfDay(to), today = startOfDay(now);
  if (t.schedule_type === "since_last") {
    const s = taskState(t, doneMs, now);
    if (s.kind === "none") return [];
    const at = s.kind === "overdue" ? today : startOfDay(s.dueAt);
    if (at >= lo && at <= hi) out.push({ at, overdue: s.kind === "overdue" });
  } else {
    const s = taskState(t, doneMs, now);
    if (s.kind === "overdue" && today >= lo && today <= hi) out.push({ at: today, overdue: true });
    const start = new Date(Math.max(+lo, +today));
    for (let d = new Date(start); d <= hi; d.setDate(d.getDate() + 1)) {
      if (!isOccurrenceDay(t, d)) continue;
      const occ = atTime(d, t.time_of_day || "09:00");
      if (occ < now && s.kind !== "overdue") continue;
      if (occ >= now && satisfied(t, doneMs, occ)) continue;
      if (s.kind === "overdue" && +startOfDay(d) === +today) continue;
      out.push({ at: startOfDay(d), overdue: false });
    }
  }
  return out;
}

export function groupDone(logs) {
  const by = {};
  for (const l of logs) { if (!l.task_id) continue; (by[l.task_id] ||= []).push(+new Date(l.done_at)); }
  for (const k in by) by[k].sort((a, b) => a - b);
  return by;
}

// tasks and logs for ONE tank.
export function healthFor(tasks, logs, asOf = new Date()) {
  const done = groupDone(logs);
  const items = tasks.map((t) => ({ task: t, st: taskState(t, done[t.id] || [], asOf) })).filter((x) => x.st.kind !== "none");
  const scores = {};
  for (const c of CAT_KEYS) {
    const mine = items.filter((x) => x.task.category === c);
    scores[c] = mine.length ? Math.round(mine.reduce((s, x) => s + x.st.score, 0) / mine.length) : null;
  }
  let wsum = 0, tot = 0;
  for (const c of CAT_KEYS) if (scores[c] != null) { wsum += CATS[c].weight; tot += scores[c] * CATS[c].weight; }
  const overall = wsum ? Math.round(tot / wsum) : null;
  items.sort((a, b) => a.st.dueAt - b.st.dueAt);
  return { items, scores, overall, label: healthLabel(overall) };
}

export function healthLabel(n) {
  if (n == null) return "No data yet";
  if (n >= 90) return "Thriving";
  if (n >= 75) return "Healthy";
  if (n >= 55) return "Needs attention";
  return "Neglected";
}

// A "clean day" is a day that ended with nothing overdue. Streak = clean days in a row up to today.
export function streaks(tasks, logs, now = new Date()) {
  const active = tasks.filter((t) => t.is_active && t.schedule_type !== "none");
  if (!active.length) return { current: 0, best: 0 };
  const first = startOfDay(new Date(Math.min(...active.map((t) => +new Date(t.created_at)))));
  const done = groupDone(logs);
  const clean = (d, asOf) => active.every((t) => taskState(t, done[t.id] || [], asOf).kind !== "overdue");
  const span = Math.min(365, daysBetween(first, now));
  let current = 0, best = 0, run = 0, broken = false;
  for (let i = 0; i <= span; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const asOf = i === 0 ? now : endOfDay(d);
    if (clean(d, asOf)) { run++; if (!broken) current = run; } else { broken = true; run = 0; }
    best = Math.max(best, run);
  }
  return { current, best };
}

/* ------------------------------------------------------------------ badges */
export const BADGE_FAMILIES = [
  { id: "streak", label: "Clean-day streak", color: "lime", unit: "day clean streak", unit1: "day clean streak", levels: [3, 7, 14, 30, 60, 100, 200, 365] },
  { id: "water", label: "Water changes", color: "vio", unit: "water changes", unit1: "water change", levels: [1, 5, 10, 25, 50, 100] },
  { id: "testing", label: "Testing", color: "orc", unit: "tests logged", unit1: "test logged", levels: [1, 5, 10, 25, 50, 100] },
  { id: "filter", label: "Filter care", color: "terra", unit: "filter cleanings", unit1: "filter cleaning", levels: [1, 5, 10, 25] },
  { id: "care", label: "Plants and upkeep", color: "orc", unit: "upkeep tasks", unit1: "upkeep task", levels: [1, 10, 25, 50] },
  { id: "total", label: "Total care", color: "sand", unit: "tasks logged", unit1: "task logged", levels: [10, 50, 100, 250, 500] },
];

export function badgeProgress({ logs, bestStreak }) {
  const count = (c) => logs.filter((l) => l.category === c).length;
  return { streak: bestStreak || 0, water: count("water"), testing: count("testing"), filter: count("filter"), care: count("care"), total: logs.length };
}

export function allBadges(progress) {
  const out = [];
  for (const f of BADGE_FAMILIES) for (const n of f.levels) out.push({ key: `${f.id}_${n}`, family: f.id, level: n, color: f.color, label: `${n} ${n === 1 ? f.unit1 : f.unit}`, earned: (progress[f.id] || 0) >= n });
  return out;
}
export const earnedKeys = (progress) => allBadges(progress).filter((b) => b.earned).map((b) => b.key);
