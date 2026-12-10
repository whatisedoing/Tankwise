// 12-hour date and time helpers. Browser time inputs follow the phone's locale, so these use plain selects.
const pad = (n) => String(n).padStart(2, "0");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function localInputValue(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const toLocalValue = (iso) => localInputValue(new Date(iso));

// "17:05" or "17:05:00" -> "5:05 PM"
export function fmtClock(t) {
  if (!t) return "";
  const [h, m] = String(t).split(":").map((n) => parseInt(n, 10));
  return `${h % 12 || 12}:${pad(m || 0)} ${h >= 12 ? "PM" : "AM"}`;
}
export const fmtTime = (d) => { const x = new Date(d); return fmtClock(`${x.getHours()}:${x.getMinutes()}`); };
export const fmtDay = (d) => { const x = new Date(d); return `${DOW[x.getDay()]} ${x.getDate()} ${MON[x.getMonth()]}`; };
export const fmtDateTime = (d) => { const x = new Date(d); return `${MON[x.getMonth()]} ${x.getDate()}, ${fmtTime(x)}`; };

const opt = (v, label, cur) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${label}</option>`;

function timeSelects(id, hh, mm) {
  const h12 = hh % 12 || 12, ap = hh >= 12 ? "PM" : "AM";
  const hours = Array.from({ length: 12 }, (_, i) => opt(i + 1, i + 1, h12)).join("");
  const mins = Array.from({ length: 60 }, (_, i) => opt(i, pad(i), mm)).join("");
  return `<select class="select tsel" id="${id}-h" aria-label="Hour">${hours}</select><span class="tcolon">:</span><select class="select tsel" id="${id}-m" aria-label="Minute">${mins}</select><select class="select tsel" id="${id}-p" aria-label="AM or PM">${opt("AM", "AM", ap)}${opt("PM", "PM", ap)}</select>`;
}
function readTime(root, id) {
  const h = parseInt(root.querySelector(`#${id}-h`).value, 10) % 12, m = parseInt(root.querySelector(`#${id}-m`).value, 10);
  return [h + (root.querySelector(`#${id}-p`).value === "PM" ? 12 : 0), m];
}

// Time of day only. value "HH:MM" (24h) in and out.
export function timeField(id, value = "09:00") {
  const [hh, mm] = String(value || "09:00").split(":").map((n) => parseInt(n, 10));
  return `<div class="dtrow">${timeSelects(id, hh || 0, mm || 0)}</div>`;
}
export function readTimeField(root, id) {
  if (!root.querySelector(`#${id}-h`)) return null;
  const [h, m] = readTime(root, id);
  return `${pad(h)}:${pad(m)}`;
}

// Date and time. value "YYYY-MM-DDTHH:MM" in and out. max is a "YYYY-MM-DD" cap for the date.
export function dateTimeField(id, value, max) {
  const v = value || localInputValue();
  const [d, t] = v.split("T"); const [hh, mm] = t.split(":").map((n) => parseInt(n, 10));
  return `<div class="dtrow"><input class="input dsel" type="date" id="${id}-d" ${max ? `max="${max}"` : ""} value="${d}">${timeSelects(id, hh, mm)}</div>`;
}
export function readDateTime(root, id) {
  const d = root.querySelector(`#${id}-d`);
  if (!d || !d.value) return null;
  const [h, m] = readTime(root, id);
  return `${d.value}T${pad(h)}:${pad(m)}`;
}
