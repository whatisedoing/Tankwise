// Photo attachments shared by the log timeline and the filter pages (day photos, item photos, basket photos).
import { db } from "./db.js";

let C = null;
export function init(ctx) { C = ctx; }
const st = () => C.state;
const esc = (s) => C.esc(s);

export async function load() { st().attachments = await db.attachments(); }

export const dayOf = (iso) => new Date(iso).toLocaleDateString("en-CA");
export const attachOf = (pred) => st().attachments.filter(pred).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

// Opens the phone's photo picker and resolves with the chosen files (an empty list if it is cancelled).
export function pickFiles(multiple = true) {
  return new Promise((res) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = "image/*"; i.multiple = multiple; i.className = "hidden";
    document.body.appendChild(i);
    const done = (v) => { i.remove(); res(v); };
    i.onchange = () => done([...i.files]);
    i.addEventListener("cancel", () => done([]));
    i.click();
  });
}

// base: { tank_id, day, log_id?, event_id?, equipment_id?, level? }
export async function addAttachments(base, files, caption = null) {
  const rows = [];
  for (const f of files) {
    try {
      const path = await db.uploadPhoto(f, st().user.id, base.tank_id);
      const row = await db.addAttachment({ ...base, path, caption });
      st().attachments.push(row); rows.push(row);
    } catch (e) { C.toast("A photo did not upload: " + (e.message || e), true); }
  }
  return rows;
}

export const thumbsHtml = (list, extra = "") => list.length
  ? `<div class="athumbs">${list.map((a) => `<button class="athumb" data-act="att-open" data-id="${a.id}" aria-label="${esc(a.caption || "Photo")}"><img data-path="${esc(a.path)}" alt="" loading="lazy">${a.level != null ? `<span class="pcov">${a.level === 0 ? "S" : a.level}</span>` : ""}</button>`).join("")}${extra}</div>`
  : extra ? `<div class="athumbs">${extra}</div>` : "";

export function openAttach(id) {
  const a = st().attachments.find((x) => x.id === id);
  if (!a) return;
  const eq = a.equipment_id ? st().equipment.find((x) => x.id === a.equipment_id) : null;
  const lvls = eq ? (eq.has_coarse || a.level === 0 ? [0] : []).concat(Array.from({ length: Math.max(eq.trays || 4, a.level || 0) }, (_, i) => i + 1)) : [];
  const s = C.sheet("");
  s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:20px">Photo</h2></div><div class="body">
    <div class="bigphoto"><img data-path="${esc(a.path)}" alt=""></div>
    <div class="field"><label>Caption</label><input class="input" id="a-cap" placeholder="Optional" value="${esc(a.caption || "")}"></div>
    <div class="grid2"><div class="field"><label>Date</label><input class="input" id="a-day" type="date" value="${esc(a.day)}"></div>
    ${eq ? `<div class="field"><label>Basket</label><select class="select" id="a-lv">${lvls.map((i) => `<option value="${i}" ${a.level === i ? "selected" : ""}>${i === 0 ? "Coarse sponge" : "Basket " + i}</option>`).join("")}</select></div>` : ""}</div>
    <button class="btn danger" id="a-del">Delete this photo</button></div>
    <div class="foot"><button class="btn ghost" data-x2>Close</button><button class="btn primary" id="a-save">Save</button></div>`;
  C.hydratePhotos();
  s.root.querySelector("[data-x]").onclick = s.close;
  s.root.querySelector("[data-x2]").onclick = s.close;
  s.root.querySelector("#a-save").onclick = async () => {
    try { const up = await db.updateAttachment(a.id, { caption: C.val(s.root, "a-cap").trim() || null, day: C.val(s.root, "a-day") || a.day, ...(eq ? { level: parseInt(C.val(s.root, "a-lv"), 10) } : {}) }); st().attachments = st().attachments.map((x) => (x.id === a.id ? up : x)); s.close(); C.render(); C.toast("Saved"); }
    catch (e) { C.toast(e.message || "Could not save", true); }
  };
  s.root.querySelector("#a-del").onclick = async () => {
    if (!confirm("Delete this photo?")) return;
    try { await db.deleteAttachment(a.id); db.removePhoto(a.path); st().attachments = st().attachments.filter((x) => x.id !== a.id); s.close(); C.render(); C.toast("Photo deleted"); }
    catch (e) { C.toast(e.message || "Could not delete", true); }
  };
}

export async function onAct(act, a) {
  if (act === "att-open") return openAttach(a.dataset.id), true;
  return false;
}
