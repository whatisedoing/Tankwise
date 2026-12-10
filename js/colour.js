// Colour matching for test strips. Pure functions, no page code.

function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function rgbToLab([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b);
  let x = (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) / 0.95047;
  let y = R * 0.2126729 + G * 0.7151522 + B * 0.072175;
  let z = (R * 0.0193339 + G * 0.119192 + B * 0.9503041) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Scale channels so a patch that should be white reads as white. Cancels warm or cool lighting.
export function whiteBalance(rgb, white) {
  if (!white) return rgb;
  return rgb.map((v, i) => Math.max(0, Math.min(255, Math.round((v * 255) / Math.max(1, white[i])))));
}

// Average the pixels in a small square around (cx, cy) of an ImageData-like {data,width,height}.
export function sampleAverage(img, cx, cy, radius = 6) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = Math.max(0, cy - radius); y <= Math.min(img.height - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(img.width - 1, cx + radius); x++) {
      const i = (y * img.width + x) * 4;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
    }
  }
  return n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : [0, 0, 0];
}

export const hex = ([r, g, b]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

/**
 * swatches: [{value, rgb:[r,g,b]}] in any order. Returns the value read from the colour.
 * It finds the closest swatch, then slides toward the closer neighbour along the line between them.
 * confidence is based on how far the colour is from that line: "good", "fair" or "poor".
 */
export function matchColour(rgb, swatches) {
  const sw = (swatches || []).filter((s) => s && s.rgb && Number.isFinite(+s.value)).map((s) => ({ value: +s.value, lab: rgbToLab(s.rgb) })).sort((a, b) => a.value - b.value);
  if (!sw.length) return null;
  const lab = rgbToLab(rgb);
  let bi = 0;
  sw.forEach((s, i) => { if (dist(lab, s.lab) < dist(lab, sw[bi].lab)) bi = i; });
  let best = { value: sw[bi].value, off: dist(lab, sw[bi].lab), t: 0, nearest: sw[bi].value };
  for (const j of [bi - 1, bi + 1]) {
    if (j < 0 || j >= sw.length) continue;
    const a = sw[bi].lab, b = sw[j].lab;
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
    let t = ((lab[0] - a[0]) * ab[0] + (lab[1] - a[1]) * ab[1] + (lab[2] - a[2]) * ab[2]) / len2;
    t = Math.max(0, Math.min(1, t));
    const p = [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]];
    const off = dist(lab, p);
    if (off < best.off - 1e-9) best = { value: sw[bi].value + t * (sw[j].value - sw[bi].value), off, t, nearest: sw[bi].value };
  }
  const confidence = best.off < 12 ? "good" : best.off < 25 ? "fair" : "poor";
  return { value: best.value, nearest: best.nearest, off: Math.round(best.off * 10) / 10, confidence };
}

// Tidy a number for display: whole numbers for big values, up to two decimals for small ones.
export function fmtValue(v) {
  if (v == null || !Number.isFinite(v)) return "-";
  const a = Math.abs(v);
  if (a >= 100) return String(Math.round(v));
  if (a >= 10) return String(Math.round(v * 10) / 10);
  return String(Math.round(v * 100) / 100);
}

export function status(v, p) {
  if (p.ideal_min == null && p.ideal_max == null) return "none";
  if (p.ideal_min != null && v < +p.ideal_min) return "low";
  if (p.ideal_max != null && v > +p.ideal_max) return "high";
  return "ok";
}
