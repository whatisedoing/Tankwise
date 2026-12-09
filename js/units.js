// Everything is stored in metric (litres, cm, Celsius). These helpers convert for display and input.
export const DEFAULT_UNITS = { volume: "gal", length: "in", temp: "f" };

const GAL = 3.785411784;
const IN = 2.54;

export const UNIT_OPTIONS = {
  volume: [["gal", "Gallons (US)"], ["l", "Litres"]],
  length: [["in", "Inches"], ["cm", "Centimetres"]],
  temp: [["f", "Fahrenheit"], ["c", "Celsius"]],
};

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export const volToDisplay = (l, u) => (l == null ? null : round(u.volume === "gal" ? l / GAL : l, 1));
export const volFromInput = (v, u) => (v === "" || v == null || isNaN(+v) ? null : u.volume === "gal" ? +v * GAL : +v);
export const lenToDisplay = (cm, u) => (cm == null ? null : round(u.length === "in" ? cm / IN : cm, 1));
export const lenFromInput = (v, u) => (v === "" || v == null || isNaN(+v) ? null : u.length === "in" ? +v * IN : +v);
export const tempToDisplay = (c, u) => (c == null ? null : round(u.temp === "f" ? (c * 9) / 5 + 32 : c, 1));
export const tempFromInput = (v, u) => (v === "" || v == null || isNaN(+v) ? null : u.temp === "f" ? ((+v - 32) * 5) / 9 : +v);

export const volLabel = (u) => (u.volume === "gal" ? "gal" : "L");
export const lenLabel = (u) => (u.length === "in" ? "in" : "cm");
export const tempLabel = (u) => (u.temp === "f" ? "°F" : "°C");

export const fmtVol = (l, u) => (l == null ? "-" : `${volToDisplay(l, u)} ${volLabel(u)}`);
export const fmtTemp = (c, u) => (c == null ? "-" : `${tempToDisplay(c, u)}${tempLabel(u)}`);
export const fmtDims = (t, u) =>
  t.length_cm && t.width_cm && t.height_cm
    ? `${lenToDisplay(t.length_cm, u)} x ${lenToDisplay(t.width_cm, u)} x ${lenToDisplay(t.height_cm, u)} ${lenLabel(u)}`
    : "-";

// Gross volume from dimensions, in litres.
export const grossLitres = (lcm, wcm, hcm) => (lcm && wcm && hcm ? (lcm * wcm * hcm) / 1000 : null);

export function ageText(dateStr) {
  if (!dateStr) return "Age not set";
  const start = new Date(dateStr + "T00:00:00");
  const now = new Date();
  let days = Math.floor((now - start) / 86400000);
  if (days < 0) return "Starts " + dateStr;
  if (days < 1) return "Set up today";
  if (days < 60) return `${days} day${days === 1 ? "" : "s"} old`;
  let months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 24) return `${months} month${months === 1 ? "" : "s"} old`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} yr${y === 1 ? "" : "s"}${m ? " " + m + " mo" : ""} old`;
}
