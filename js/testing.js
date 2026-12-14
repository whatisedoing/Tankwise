// Water testing: strip types and calibration, reading a strip from a photo, results and trends.
import { db } from "./db.js";
import * as K from "./colour.js";
import * as M from "./maint.js";
import * as DT from "./dt.js";

let C = null;
export function init(ctx) { C = ctx; }
const st = () => C.state;
const esc = (s) => C.esc(s);

export async function load() {
  const [strips, params, tests, values] = await Promise.all([db.stripTypes(), db.stripParams(), db.tests(), db.testValues()]);
  st().strips = strips; st().params = params; st().tests = tests; st().testValues = values;
}
const paramsOf = (stripId) => st().params.filter((p) => p.strip_type_id === stripId).sort((a, b) => a.sort_order - b.sort_order);
const swatchesOf = (p) => (Array.isArray(p.swatches) ? p.swatches : []);

const PRESETS = {
  multi: { name: "Aquarium Co-op Multi-Test Strips", brand: "Aquarium Co-op", params: [["Nitrate", "ppm"], ["Nitrite", "ppm"], ["pH", ""], ["GH", "ppm"], ["KH", "ppm"], ["Chlorine", "ppm"]] },
  ammonia: { name: "Aquarium Co-op Ammonia Strips", brand: "Aquarium Co-op", params: [["Ammonia", "ppm"]] },
};

/* ------------------------------------------------------------- photo pad */
async function loadPhoto(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch (e) { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const s = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * s); canvas.height = Math.round(bmp.height * s);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx, img: ctx.getImageData(0, 0, canvas.width, canvas.height) };
}

// photo = { cur } object kept by the flow so the picture survives redraws.
function mountPad(host, photo, onTap) {
  host.innerHTML = `<label class="photobtn"><input type="file" accept="image/*" hidden id="pad-file"><span id="pad-lbl"></span></label><div class="padwrap"></div><p class="hint">Tap the colour you want to read. Good, even light and no flash give the best match.</p>`;
  const wrap = host.querySelector(".padwrap"), lbl = host.querySelector("#pad-lbl");
  const attach = () => {
    wrap.innerHTML = ""; lbl.textContent = photo.cur ? "Change photo" : "Take or choose a photo";
    if (!photo.cur) return;
    const { canvas, ctx, img } = photo.cur;
    wrap.appendChild(canvas);
    canvas.onclick = (ev) => {
      const r = canvas.getBoundingClientRect();
      const x = Math.round(((ev.clientX - r.left) * canvas.width) / r.width), y = Math.round(((ev.clientY - r.top) * canvas.height) / r.height);
      const rad = Math.max(3, Math.round(canvas.width / 150));
      const rgb = K.sampleAverage(img, x, y, rad);
      ctx.lineWidth = 3; ctx.strokeStyle = "#000"; ctx.beginPath(); ctx.arc(x, y, rad + 5, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, rad + 5, 0, 7); ctx.stroke();
      onTap(rgb);
    };
  };
  attach();
  host.querySelector("#pad-file").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { photo.cur = await loadPhoto(f); attach(); } catch (er) { C.toast("Could not open that photo", true); }
  };
}

/* ------------------------------------------------------------- Water tab */
const STAT = { low: ["Low", "st-low"], high: ["High", "st-high"], ok: ["In range", "st-ok"], none: ["", ""] };

function spark(vals) {
  if (vals.length < 2) return "";
  const w = 90, h = 26, mn = Math.min(...vals), mx = Math.max(...vals), span = mx - mn || 1;
  const pts = vals.map((v, i) => `${(i * w) / (vals.length - 1)},${h - 3 - ((v - mn) / span) * (h - 6)}`).join(" ");
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#C2D65A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const dayStr = (iso) => new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });

export function waterTab(t) {
  const tests = st().tests.filter((x) => x.tank_id === t.id).sort((a, b) => new Date(b.tested_at) - new Date(a.tested_at) || new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const buttons = t.archived ? "" : `<div style="display:flex;gap:10px;margin-bottom:14px"><button class="btn primary" data-act="new-test">New test</button><button class="btn secondary" data-act="strips">Test strips</button></div>`;
  if (!tests.length) return buttons + `<div class="card empty">No water tests yet. Tap New test to read a strip from a photo.</div>`;
  const byTest = {};
  st().testValues.forEach((v) => (byTest[v.test_id] ||= []).push(v));
  // latest + history per parameter name
  const series = {};
  for (const x of tests.slice().reverse()) for (const v of byTest[x.id] || []) (series[v.param_name] ||= []).push({ at: x.tested_at, v: +v.value, unit: v.unit, pid: v.param_id });
  const cards = Object.entries(series).map(([name, arr]) => {
    const last = arr[arr.length - 1];
    const p = st().params.find((q) => q.id === last.pid);
    const s = p ? K.status(last.v, p) : "none";
    const [lab, cls] = STAT[s];
    return `<div class="rcard"><div class="rn">${esc(name)}</div><div class="rv">${K.fmtValue(last.v)}<small>${esc(last.unit || "")}</small></div>${lab ? `<span class="stchip ${cls}">${lab}</span>` : ""}${spark(arr.slice(-10).map((x) => x.v))}<div class="rd">${dayStr(last.at)}</div></div>`;
  }).join("");
  const hist = tests.slice(0, 300).map((x) => {
    const vals = (byTest[x.id] || []).map((v) => `${esc(v.param_name)} ${K.fmtValue(+v.value)}`).join(" - ");
    return `<button class="item" style="text-align:left;width:100%" data-act="edit-test" data-id="${x.id}"><div>${DT.fmtDateTime(x.tested_at)}<div class="sub">${vals || "No values"}${x.notes ? " - " + esc(x.notes) : ""}</div></div><span class="end">${C.ICON.edit}</span></button>`;
  }).join("");
  return `${buttons}<div class="rgrid">${cards}</div><div class="section-title">Past tests</div><p class="hint" style="margin:0 2px 8px">Tap a test to edit or delete it.</p><div class="list">${hist}</div>`;
}

export async function onAct(act, a) {
  if (act === "new-test") return openTest(), true;
  if (act === "strips") return openStrips(), true;
  if (act === "new-strip") return flowStrip(null), true;
  if (act === "edit-strip") return flowStrip(a.dataset.id), true;
  if (act === "edit-test") return editTest(a.dataset.id), true;
  if (act === "del-test") {
    if (!confirm("Delete this water test?")) return true;
    try {
      await db.deleteTest(a.dataset.id);
      st().tests = st().tests.filter((x) => x.id !== a.dataset.id);
      st().testValues = st().testValues.filter((x) => x.test_id !== a.dataset.id);
      C.render(); C.toast("Test deleted");
    } catch (e) { C.toast(e.message || "Could not delete", true); }
    return true;
  }
  return false;
}

/* ------------------------------------------------------ strip manager */
function openStrips() {
  const s = C.sheet("");
  const draw = () => {
    const rows = st().strips.map((x) => {
      const ps = paramsOf(x.id), cal = ps.filter((p) => swatchesOf(p).length >= 2).length;
      return `<button class="item" style="text-align:left;width:100%" data-edit="${x.id}"><span class="dot" style="background:${cal === ps.length && ps.length ? "#AFBB7E" : "#D4825C"}"></span><div>${esc(x.name)}<div class="sub">${ps.length} parameter${ps.length === 1 ? "" : "s"} - ${cal === ps.length && ps.length ? "calibrated" : `${cal} of ${ps.length} calibrated`}</div></div></button>`;
    }).join("");
    s.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><span style="flex:1"></span></div>
      <div class="body"><h2>Test strips</h2><p class="lead">Each strip type needs its colour chart calibrated once. Add any brand you use.</p>
      ${rows ? `<div class="list">${rows}</div>` : `<div class="card empty">No strips yet.</div>`}
      <div style="margin-top:16px"><button class="btn primary" data-new>Add a strip type</button></div></div>`;
    s.root.querySelector("[data-x]").onclick = s.close;
    s.root.querySelector("[data-new]").onclick = () => { s.close(); flowStrip(null); };
    s.root.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { s.close(); flowStrip(b.dataset.edit); }));
  };
  draw();
}

/* ----------------------------------------------------- strip editor/calibrate */
function flowStrip(id, after) {
  const existing = id ? st().strips.find((x) => x.id === id) : null;
  const d = existing
    ? { name: existing.name, brand: existing.brand || "", params: paramsOf(id).map((p) => ({ id: p.id, name: p.name, unit: p.unit || "", ideal_min: p.ideal_min ?? "", ideal_max: p.ideal_max ?? "", swatches: swatchesOf(p).map((x) => ({ ...x })) })), active: 0, pending: null, white: null }
    : { name: "", brand: "", params: [], active: 0, pending: null, white: null };
  const photo = { cur: null };
  const blank = () => ({ id: null, name: "", unit: "", ideal_min: "", ideal_max: "", swatches: [] });

  const collectParams = (r, x) => {
    r.querySelectorAll("[data-row]").forEach((row) => {
      const p = x.params[+row.dataset.row]; if (!p) return;
      p.name = row.querySelector(".pn-name").value; p.unit = row.querySelector(".pn-unit").value;
      p.ideal_min = row.querySelector(".pn-min").value; p.ideal_max = row.querySelector(".pn-max").value;
    });
  };

  const steps = [
    { html: (x) => `<h2>${existing ? "Edit strip" : "New test strip"}</h2><p class="lead">Name the strip so you can tell them apart.</p>
      <div class="field"><label>Name</label><input class="input" id="s-name" placeholder="Aquarium Co-op Multi-Test Strips" value="${esc(x.name)}"></div>
      <div class="field"><label>Brand</label><input class="input" id="s-brand" value="${esc(x.brand)}"></div>
      ${existing ? "" : `<div class="section-title">Start from a preset</div><div class="chips"><button class="chipbtn" data-preset="multi">Aquarium Co-op multi-test (6 tests)</button><button class="chipbtn" data-preset="ammonia">Aquarium Co-op ammonia</button></div><p class="hint">A preset fills in the parameter names. You still calibrate the colours from your own chart.</p>`}`,
      bind: (r, x, c) => r.querySelectorAll("[data-preset]").forEach((b) => (b.onclick = () => {
        const pr = PRESETS[b.dataset.preset];
        x.name = pr.name; x.brand = pr.brand; x.params = pr.params.map(([n, u]) => ({ ...blank(), name: n, unit: u }));
        c.redraw(); C.toast("Preset filled in");
      })),
      collect: (r, x) => { x.name = C.val(r, "s-name"); x.brand = C.val(r, "s-brand"); }, validate: (x) => (x.name.trim() ? null : "Give the strip a name") },

    { html: (x) => `<h2>What does it test?</h2><p class="lead">One row per colour pad. Use the units printed on your chart (ppm or degrees of hardness). Ideal range is optional and only used to flag results.</p>
      ${x.params.map((p, i) => `<div class="prow2" data-row="${i}"><div class="grid2"><div class="field"><label>Name</label><input class="input pn-name" value="${esc(p.name)}"></div><div class="field"><label>Unit</label><input class="input pn-unit" value="${esc(p.unit)}"></div></div>
        <div class="grid2"><div class="field"><label>Ideal min</label><input class="input pn-min" type="number" step="any" inputmode="decimal" value="${esc(p.ideal_min)}"></div><div class="field"><label>Ideal max</label><input class="input pn-max" type="number" step="any" inputmode="decimal" value="${esc(p.ideal_max)}"></div></div>
        <button class="btn ghost" style="min-height:36px;padding:4px 12px;font-size:13px" data-rm="${i}">Remove</button></div>`).join("")}
      <button class="btn secondary" data-add>Add a parameter</button>`,
      bind: (r, x, c) => {
        r.querySelector("[data-add]").onclick = () => { collectParams(r, x); x.params.push(blank()); c.redraw(); };
        r.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { collectParams(r, x); x.params.splice(+b.dataset.rm, 1); c.redraw(); }));
      },
      collect: collectParams, validate: (x) => (!x.params.length ? "Add at least one parameter" : x.params.some((p) => !p.name.trim()) ? "Every parameter needs a name" : null) },

    { nextLabel: "Next", html: (x) => {
        const p = x.params[x.active] || x.params[0];
        return `<h2>Calibrate the colours</h2><p class="lead">Photograph the colour chart for this strip. Pick a parameter, tap one swatch, type the number printed under it, and add it. Add every swatch you want to read. You can skip this and finish later.</p>
        <div id="padhost"></div>
        <div class="chips"><button class="chipbtn ${x.mode === "white" ? "sel" : ""}" id="white-btn">${x.white ? "White set - tap to redo" : "Tap a white area first (optional)"}</button></div>
        <div class="chips ptabs">${x.params.map((q, i) => `<button class="chipbtn ${i === x.active ? "sel" : ""}" data-pt="${i}">${esc(q.name)} <span class="cnt">${q.swatches.length}</span></button>`).join("")}</div>
        <div class="swlist">${p.swatches.slice().sort((a, b) => a.value - b.value).map((s2) => `<span class="swchip"><i style="background:${K.hex(s2.rgb)}"></i>${esc(K.fmtValue(+s2.value))}<button data-sw="${s2.value}" aria-label="Remove">x</button></span>`).join("") || `<span class="hint">No swatches yet for ${esc(p.name)}.</span>`}</div>
        <div class="addsw ${x.pending ? "" : "off"}"><i id="pend" style="background:${x.pending ? K.hex(x.pending) : "#444"}"></i><input class="input" id="sw-val" type="number" step="any" inputmode="decimal" placeholder="Value under this swatch"><button class="btn secondary" id="sw-add" style="min-height:44px;padding:8px 16px">Add</button></div>`;
      },
      bind: (r, x, c) => {
        mountPad(r.querySelector("#padhost"), photo, (rgb) => {
          if (x.mode === "white") { x.white = rgb; x.mode = null; C.toast("White set"); c.redraw(); return; }
          x.pending = K.whiteBalance(rgb, x.white);
          r.querySelector(".addsw").classList.remove("off");
          r.querySelector("#pend").style.background = K.hex(x.pending);
          r.querySelector("#sw-val").focus();
        });
        r.querySelector("#white-btn").onclick = () => { x.mode = x.mode === "white" ? null : "white"; if (x.mode) C.toast("Now tap a white area of the chart"); c.redraw(); };
        r.querySelectorAll("[data-pt]").forEach((b) => (b.onclick = () => { x.active = +b.dataset.pt; x.pending = null; c.redraw(); }));
        r.querySelectorAll("[data-sw]").forEach((b) => (b.onclick = () => { const p = x.params[x.active]; p.swatches = p.swatches.filter((s2) => String(s2.value) !== b.dataset.sw); c.redraw(); }));
        r.querySelector("#sw-add").onclick = () => {
          const v = parseFloat(C.val(r, "sw-val"));
          if (!x.pending) return C.toast("Tap a swatch on the photo first", true);
          if (!Number.isFinite(v)) return C.toast("Type the number printed under that swatch", true);
          const p = x.params[x.active];
          p.swatches = p.swatches.filter((s2) => +s2.value !== v).concat([{ value: v, rgb: x.pending }]);
          x.pending = null; c.redraw();
        };
      } },

    { nextLabel: existing ? "Save changes" : "Save strip", html: (x) => `<h2>Looks good?</h2><div class="review"><div class="r"><span>Strip</span><span>${esc(x.name)}</span></div>
      ${x.params.map((p) => `<div class="r"><span>${esc(p.name)}</span><span>${p.swatches.length >= 2 ? p.swatches.length + " swatches" : "not calibrated"}</span></div>`).join("")}</div>
      ${existing ? `<div class="section-title">Danger zone</div><button class="btn danger" data-del>Delete this strip</button><p class="hint">Past results are kept.</p>` : ""}`,
      bind: (r) => { const b = r.querySelector("[data-del]"); if (b) b.onclick = async () => {
        if (!confirm(`Delete "${existing.name}"?`)) return;
        try { await db.deleteStripType(existing.id); st().strips = st().strips.filter((y) => y.id !== existing.id); st().params = st().params.filter((p) => p.strip_type_id !== existing.id); r.remove(); document.body.style.overflow = ""; C.render(); C.toast("Strip deleted"); }
        catch (e) { C.toast(e.message || "Could not delete", true); } }; } },
  ];

  C.runFlow({
    steps, data: d,
    save: async (x) => {
      const num = (v) => (v === "" || v == null || !Number.isFinite(+v) ? null : +v);
      let type;
      if (existing) { type = await db.updateStripType(existing.id, { name: x.name.trim(), brand: x.brand.trim() || null }); st().strips = st().strips.map((y) => (y.id === type.id ? type : y)); }
      else { type = await db.addStripType({ name: x.name.trim(), brand: x.brand.trim() || null }); st().strips.push(type); }
      const keep = new Set(x.params.filter((p) => p.id).map((p) => p.id));
      for (const old of paramsOf(type.id)) if (!keep.has(old.id)) { await db.deleteStripParam(old.id); st().params = st().params.filter((p) => p.id !== old.id); }
      const fresh = [];
      for (let i = 0; i < x.params.length; i++) {
        const p = x.params[i];
        const row = { name: p.name.trim(), unit: p.unit.trim() || null, sort_order: i, swatches: p.swatches, ideal_min: num(p.ideal_min), ideal_max: num(p.ideal_max) };
        if (p.id) { const u = await db.updateStripParam(p.id, row); st().params = st().params.map((q) => (q.id === u.id ? u : q)); }
        else fresh.push({ ...row, strip_type_id: type.id });
      }
      if (fresh.length) st().params.push(...(await db.addStripParams(fresh)));
      C.render();
      return type;
    },
    done: (root, type, close) => C.doneScreen(root, "Strip saved", `${esc(type.name)} is ready. ${paramsOf(type.id).some((p) => swatchesOf(p).length < 2) ? "Some parameters still need calibrating. Open Test strips any time to finish." : "You can read it from a photo now."}`,
      [{ label: after ? "Continue" : "Done", fn: () => { close(); if (after) after(); } }]),
  });
}

/* ------------------------------------------------------------- run a test */
export function openTest() {
  const t = C.activeTank();
  if (!t) { C.toast("Add a tank first", true); return; }
  if (!st().strips.length) { C.toast("Let's set up a test strip first"); flowStrip(null, openTest); return; }
  const nowLocal = () => DT.localInputValue();
  const d = { strip_id: st().strips[st().strips.length - 1].id, rgbs: {}, values: {}, white: null, mode: null, active: null, when: nowLocal(), notes: "" };
  const photo = { cur: null };
  const steps = [];

  if (st().strips.length > 1) {
    steps.push({ html: (x) => `<h2>Which strip?</h2><p class="lead">Pick the type you used.</p>${C.choiceHtml(st().strips.map((s) => [s.id, esc(s.name), `${paramsOf(s.id).length} parameters`]), x.strip_id)}`,
      bind: (r, x, c) => C.bindChoices(r, (v) => { x.strip_id = v; x.rgbs = {}; x.values = {}; setTimeout(c.next, 160); }) });
  }

  steps.push({
    html: (x) => {
      const ps = paramsOf(x.strip_id);
      const uncal = ps.filter((p) => swatchesOf(p).length < 2);
      return `<h2>Read the strip</h2><p class="lead">Photograph the strip beside its chart in even light, then tap each pad. You can also type any value yourself.</p>
      ${uncal.length ? `<p class="hint warn">${uncal.map((p) => esc(p.name)).join(", ")} ${uncal.length === 1 ? "is" : "are"} not calibrated yet, so type ${uncal.length === 1 ? "it" : "those"} in by hand or calibrate under Test strips.</p>` : ""}
      <div id="padhost"></div>
      <div class="chips"><button class="chipbtn ${x.mode === "white" ? "sel" : ""}" id="white-btn">${x.white ? "White set - tap to redo" : "Tap a white area first (optional)"}</button></div>
      <div class="plist">${ps.map((p) => `<div class="prow ${x.active === p.id ? "on" : ""}" data-p="${p.id}"><i class="sw" id="sw-${p.id}" style="background:${x.rgbs[p.id] ? K.hex(K.whiteBalance(x.rgbs[p.id], x.white)) : "transparent"}"></i><div class="pn"><b>${esc(p.name)}</b><small id="cf-${p.id}">${swatchesOf(p).length >= 2 ? "Tap its pad" : "Type a value"}</small></div><input class="input pv" id="pv-${p.id}" type="number" step="any" inputmode="decimal" placeholder="${esc(p.unit || "")}" value="${x.values[p.id] ?? ""}"></div>`).join("")}</div>`;
    },
    bind: (r, x, c) => {
      const ps = paramsOf(x.strip_id);
      if (!x.active || !ps.find((p) => p.id === x.active)) x.active = (ps.find((p) => x.values[p.id] == null) || ps[0])?.id;
      const setActive = (id) => { x.active = id; r.querySelectorAll(".prow").forEach((e) => e.classList.toggle("on", e.dataset.p === id)); };
      setActive(x.active);
      const recompute = (p) => {
        const rgb = x.rgbs[p.id]; if (!rgb) return;
        const bal = K.whiteBalance(rgb, x.white);
        r.querySelector("#sw-" + p.id).style.background = K.hex(bal);
        const m = K.matchColour(bal, swatchesOf(p));
        if (m) { x.values[p.id] = Number(K.fmtValue(m.value)); r.querySelector("#pv-" + p.id).value = x.values[p.id]; r.querySelector("#cf-" + p.id).textContent = `${m.confidence} match`; }
      };
      mountPad(r.querySelector("#padhost"), photo, (rgb) => {
        if (x.mode === "white") { x.white = rgb; x.mode = null; r.querySelector("#white-btn").textContent = "White set - tap to redo"; r.querySelector("#white-btn").classList.remove("sel"); ps.forEach(recompute); C.toast("White set"); return; }
        const p = ps.find((q) => q.id === x.active); if (!p) return;
        x.rgbs[p.id] = rgb; recompute(p);
        const next = ps.find((q) => q.id !== p.id && x.values[q.id] == null) || ps.find((q) => q.id !== p.id);
        if (next) { setActive(next.id); r.querySelector("#pv-" + next.id).scrollIntoView({ block: "nearest" }); }
      });
      r.querySelectorAll(".prow").forEach((row) => row.addEventListener("click", () => setActive(row.dataset.p)));
      r.querySelectorAll(".pv").forEach((inp) => inp.addEventListener("input", () => { const id = inp.id.slice(3); x.values[id] = inp.value === "" ? undefined : parseFloat(inp.value); }));
      r.querySelector("#white-btn").onclick = (e) => { x.mode = x.mode === "white" ? null : "white"; e.currentTarget.classList.toggle("sel", x.mode === "white"); if (x.mode) C.toast("Now tap a white area"); };
    },
    collect: (r, x) => r.querySelectorAll(".pv").forEach((inp) => { const id = inp.id.slice(3); x.values[id] = inp.value === "" ? undefined : parseFloat(inp.value); }),
    validate: (x) => (paramsOf(x.strip_id).some((p) => Number.isFinite(x.values[p.id])) ? null : "Read or type at least one value"),
  });

  steps.push({
    nextLabel: "Save test",
    html: (x) => {
      const ps = paramsOf(x.strip_id).filter((p) => Number.isFinite(x.values[p.id]));
      return `<h2>Check the readings</h2><div class="review">${ps.map((p) => { const s = K.status(x.values[p.id], p); const [lab, cls] = STAT[s]; return `<div class="r"><span>${esc(p.name)}</span><span>${K.fmtValue(x.values[p.id])} ${esc(p.unit || "")} ${lab ? `<em class="stchip ${cls}">${lab}</em>` : ""}</span></div>`; }).join("")}</div>
      <div class="field"><label>When</label>${DT.dateTimeField("w-when", x.when, C.todayISO())}</div>
      <div class="field"><label>Notes</label><textarea class="textarea" id="w-notes" placeholder="Anything odd about this test">${esc(x.notes)}</textarea></div>`;
    },
    collect: (r, x) => { x.when = DT.readDateTime(r, "w-when") || x.when; x.notes = C.val(r, "w-notes"); },
  });

  C.runFlow({
    steps, data: d,
    save: async (x) => {
      const when = new Date(x.when); const iso = (isNaN(when) ? new Date() : when).toISOString();
      const test = await db.addTest({ tank_id: t.id, strip_type_id: x.strip_id, tested_at: iso, notes: x.notes.trim() || null });
      const rows = paramsOf(x.strip_id).filter((p) => Number.isFinite(x.values[p.id])).map((p) => ({ test_id: test.id, param_id: p.id, param_name: p.name, unit: p.unit || null, value: x.values[p.id], rgb: x.rgbs[p.id] || null }));
      const saved = await db.addTestValues(rows);
      st().tests.push(test); st().testValues.push(...saved);
      const fresh = await M.logTestingTasks(t.id, iso);
      return { saved, fresh };
    },
    done: (root, res, close) => {
      const gems = res.fresh.length ? `<p>New badge: ${res.fresh.map((b) => esc(b.label)).join(", ")}</p>` : "";
      C.doneScreen(root, "Test saved", `${res.saved.length} reading${res.saved.length === 1 ? "" : "s"} recorded. Your testing tasks are marked done.${gems}`,
        [{ label: "See results", fn: () => { close(); location.hash = "#/stats/water"; } }, { label: "Done", cls: "ghost", fn: close }]);
    },
  });
}

/* ------------------------------------------------------------ edit a saved test */
function editTest(id) {
  const x = st().tests.find((y) => y.id === id);
  if (!x) return;
  const vals = st().testValues.filter((v) => v.test_id === id);
  const s2 = C.sheet("");
  s2.root.innerHTML = `<div class="top"><button class="x" data-x aria-label="Close">${C.ICON.x}</button><h2 style="font-size:22px">Edit water test</h2></div><div class="body">
    <div class="field"><label>When</label>${DT.dateTimeField("t-when", DT.toLocalValue(x.tested_at), C.todayISO())}</div>
    <div class="section-title">Readings</div><p class="hint" style="margin:0 2px 8px">Clear a box to remove that reading.</p>
    ${vals.map((v) => `<div class="prow"><div class="pn"><b>${esc(v.param_name)}</b><small>${esc(v.unit || "")}</small></div><input class="input pv" data-vid="${v.id}" type="number" step="any" inputmode="decimal" value="${esc(v.value)}"></div>`).join("") || `<div class="card empty">No readings.</div>`}
    <div class="field" style="margin-top:14px"><label>Notes</label><textarea class="textarea" id="t-notes">${esc(x.notes || "")}</textarea></div>
    <button class="btn danger" id="t-del" style="margin-top:6px">Delete this test</button></div>
    <div class="foot"><button class="btn ghost" data-x2>Cancel</button><button class="btn primary" id="t-save">Save changes</button></div>`;
  s2.root.querySelector("[data-x]").onclick = s2.close;
  s2.root.querySelector("[data-x2]").onclick = s2.close;
  s2.root.querySelector("#t-save").onclick = async (ev) => {
    const r = s2.root;
    ev.target.disabled = true;
    try {
      const when = new Date(DT.readDateTime(r, "t-when") || DT.toLocalValue(x.tested_at));
      const up = await db.updateTest(x.id, { tested_at: when.toISOString(), notes: C.val(r, "t-notes").trim() || null });
      st().tests = st().tests.map((y) => (y.id === x.id ? up : y));
      for (const inp of r.querySelectorAll("[data-vid]")) {
        const v = vals.find((q) => q.id === inp.dataset.vid);
        if (inp.value === "") { await db.deleteTestValue(v.id); st().testValues = st().testValues.filter((q) => q.id !== v.id); }
        else if (parseFloat(inp.value) !== +v.value) { const nv = await db.updateTestValue(v.id, { value: parseFloat(inp.value) }); st().testValues = st().testValues.map((q) => (q.id === nv.id ? nv : q)); }
      }
      s2.close(); C.render(); C.toast("Saved");
    } catch (e) { C.toast(e.message || "Could not save", true); ev.target.disabled = false; }
  };
  s2.root.querySelector("#t-del").onclick = async () => {
    if (!confirm("Delete this water test?")) return;
    try {
      await db.deleteTest(x.id);
      st().tests = st().tests.filter((y) => y.id !== x.id); st().testValues = st().testValues.filter((y) => y.test_id !== x.id);
      s2.close(); C.render(); C.toast("Test deleted");
    } catch (e) { C.toast(e.message || "Could not delete", true); }
  };
}

// Latest readings, shown on a tank's page.
export function tankSection(t) {
  const tests = st().tests.filter((x) => x.tank_id === t.id).sort((a, b) => new Date(b.tested_at) - new Date(a.tested_at));
  const last = tests[0];
  const vals = last ? st().testValues.filter((v) => v.test_id === last.id) : [];
  return `<div class="section-title" style="display:flex;justify-content:space-between;align-items:center"><span>Water tests</span><a class="btn secondary sm" href="#/stats/water${t.archived ? "/" + t.id : ""}" style="text-decoration:none;display:inline-flex;align-items:center">All</a></div>
  ${last ? `<div class="card"><div class="sub" style="margin-bottom:8px">Latest - ${DT.fmtDateTime(last.tested_at)}</div><div class="rgrid">${vals.map((v) => `<div class="rcard"><div class="rn">${esc(v.param_name)}</div><div class="rv">${K.fmtValue(+v.value)}<small>${esc(v.unit || "")}</small></div></div>`).join("")}</div></div>` : `<div class="card empty">No water tests for this tank yet.</div>`}`;
}
