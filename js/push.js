// Web push on this device, plus keeping the server's reminder list in step with your tasks.
import { db, sb } from "./db.js";
import { VAPID_PUBLIC_KEY } from "./config.js";
import * as T from "./tasks.js";

let C = null;
export function init(ctx) { C = ctx; }

export const status = { supported: false, permission: "default", here: false, devices: 0, ios: false, busy: false, msg: "" };

const b64 = (s) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
const bufB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function supported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function reg() {
  if (!("serviceWorker" in navigator)) return null;
  try { return await navigator.serviceWorker.register("./sw.js"); } catch (_) { return null; }
}

export async function refresh() {
  status.supported = supported();
  status.ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
  status.permission = "Notification" in window ? Notification.permission : "denied";
  status.here = false;
  if (status.supported) {
    const r = await reg();
    const sub = r ? await r.pushManager.getSubscription() : null;
    status.here = !!sub;
  }
  try { status.devices = (await db.pushSubs()).length; } catch (_) { /* table missing or offline */ }
}

export async function enable() {
  if (!supported()) throw new Error("This browser does not support push notifications.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications are blocked. Allow them for this site in your browser settings, then try again.");
  const r = await reg();
  if (!r) throw new Error("Could not start the service worker.");
  await navigator.serviceWorker.ready;
  let sub = await r.pushManager.getSubscription();
  if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC_KEY) });
  const j = sub.toJSON();
  await db.savePushSub({
    user_id: C.state.user.id, endpoint: sub.endpoint,
    p256dh: j.keys?.p256dh || bufB64(sub.getKey("p256dh")), auth: j.keys?.auth || bufB64(sub.getKey("auth")),
    label: /android/i.test(navigator.userAgent) ? "Android" : /iphone|ipad/i.test(navigator.userAgent) ? "iPhone/iPad" : "Computer",
  });
  await refresh();
}

export async function disable() {
  const r = await reg();
  const sub = r ? await r.pushManager.getSubscription() : null;
  if (sub) { const ep = sub.endpoint; await sub.unsubscribe().catch(() => {}); await db.deletePushSub(ep); }
  await refresh();
}

export async function sendTest() {
  const { data, error } = await sb.functions.invoke("aq-reminders", { body: { test: true } });
  if (error) throw new Error(error.message || "Test failed");
  return data;
}

/* ------------------------------------------------------- reminder rows */
const iso = (d) => new Date(d).toISOString();

// What the server should be holding for the next while, computed here so times follow your local clock.
export function desiredRows(state, defTime = "09:00", now = new Date()) {
  const done = T.groupDone(state.logs);
  const tankName = Object.fromEntries(state.tanks.map((t) => [t.id, t.name]));
  const rows = [];
  for (const t of state.tasks) {
    if (!tankName[t.tank_id]) continue;
    for (const r of T.reminderTimes(t, done[t.id] || [], now, defTime)) {
      rows.push({
        user_id: state.user.id, task_id: t.id, fire_at: iso(r.at),
        title: r.kind === "nag" ? `Still due: ${t.name}` : t.name,
        body: `${tankName[t.tank_id]} - ${r.kind === "nag" ? "this one is overdue" : "due now"}`,
        url: `#/tasks/${t.id}`,
      });
    }
  }
  return rows;
}

let lastSig = "", timer = null, running = false;
function signature(state) {
  const s = state.settings;
  const tk = state.tasks.map((t) => [t.id, t.is_active, t.remind, t.schedule_type, t.interval_days, t.repeat_every, t.repeat_unit, (t.weekdays || []).join(""), t.anchor_date, t.time_of_day].join("|")).join(";");
  const lg = state.logs.length + ":" + state.logs.reduce((m, l) => (l.done_at > m ? l.done_at : m), "");
  return [tk, lg, s.remind_time, s.ha_webhook_url, status.devices, new Date().toDateString()].join("#");
}

export async function syncNow(state) {
  if (running) return;
  running = true;
  try {
    const on = status.devices > 0 || !!(state.settings.ha_webhook_url || "").trim();
    const want = on ? desiredRows(state, state.settings.remind_time || "09:00") : [];
    const have = await db.reminders();
    const key = (r) => r.task_id + "@" + +new Date(r.fire_at);
    const wantKeys = new Set(want.map(key));
    const haveKeys = new Set(have.map(key));
    const drop = have.filter((r) => !wantKeys.has(key(r))).map((r) => r.id);
    const add = want.filter((r) => !haveKeys.has(key(r)));
    if (drop.length) await db.deleteReminders(drop);
    if (add.length) await db.addReminders(add);
  } catch (e) { console.warn("Reminder sync failed", e); lastSig = ""; }
  running = false;
}

// Called after every render: cheap unless something about tasks, logs or reminder settings changed.
export function maybeSync(state) {
  if (!state.user) return;
  const sig = signature(state);
  if (sig === lastSig) return;
  lastSig = sig;
  clearTimeout(timer);
  timer = setTimeout(() => syncNow(state), 2000);
}
export const forceSync = (state) => { lastSig = ""; maybeSync(state); };

/* ------------------------------------------------------- settings card */
export function card(state, DT, esc) {
  const s = state.settings;
  let line;
  if (!status.supported) line = status.ios ? "On iPhone or iPad, add Tankwise to your Home Screen first (Share, then Add to Home Screen), then open it from there to turn on notifications." : "This browser does not support push notifications.";
  else if (status.permission === "denied") line = "Notifications are blocked for this site. Allow them in your browser's site settings, then come back.";
  else if (status.here) line = "On for this device." + (status.devices > 1 ? ` ${status.devices} devices in total.` : "");
  else line = status.devices ? `Off on this device (${status.devices} other device${status.devices === 1 ? "" : "s"} on).` : "Off.";
  const canToggle = status.supported && status.permission !== "denied";
  return `<div class="card" id="remcard">
    <div class="setrow"><label>Push notifications</label><div class="hint" style="margin:0">${esc(line)}</div>
      <div class="row-btns" style="margin-top:6px">
        ${canToggle ? (status.here ? `<button class="btn ghost" data-act="push-off" ${status.busy ? "disabled" : ""}>Turn off here</button>` : `<button class="btn primary" data-act="push-on" ${status.busy ? "disabled" : ""}>Turn on here</button>`) : ""}
        ${status.here ? `<button class="btn secondary" data-act="push-test" ${status.busy ? "disabled" : ""}>Send a test</button>` : ""}
      </div>${status.msg ? `<div class="hint" style="margin:6px 0 0">${esc(status.msg)}</div>` : ""}</div>
    <div class="setrow"><label>Default reminder time</label><div class="hint" style="margin:0">Used for tasks that do not have a time of their own.</div>${DT.timeField("rem-time", s.remind_time || "09:00")}</div>
    <div class="setrow" style="margin-bottom:8px"><label>Home Assistant webhook (optional)</label><input class="input" id="ha-url" type="url" inputmode="url" placeholder="https://your-home-assistant/api/webhook/..." value="${esc(s.ha_webhook_url || "")}"><div class="hint" style="margin:0">Each reminder is also sent to this address as JSON with title, message and url.</div></div>
    <button class="btn secondary" data-act="rem-save">Save reminder settings</button></div>
  <p class="hint" style="margin-top:10px">Reminders go out within about ten minutes of their time. Tasks that repeat remind you at each occurrence. Tasks measured from the last time remind you when due, then again the next two days. Marking a task done cancels anything still waiting.</p>`;
}
