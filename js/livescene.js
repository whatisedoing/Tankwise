// Draws the fish, shrimp, snails and plants you have logged into the home tank scene.
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const PALETTE = ["#E394CF", "#C2D65A", "#E3A57A", "#6FB6E0", "#F0D36A", "#A86BE0", "#D4825C", "#7FD1C0"];
const COLORS = [[/neon|cardinal|blue|azure/, "#4FB3E8"], [/ember|orange|sunset|gold|yellow|lemon/, "#F0A84A"], [/cherry|red|fire|rummy|ruby|crimson/, "#E8554F"], [/black|dark|ink/, "#6B4F86"], [/white|albino|silver|pearl|ghost/, "#EDE6F2"], [/green|emerald|jade/, "#86C45F"], [/panda|zebra|tiger|clown|leopard|spot/, "#E8D8B0"], [/betta|purple|violet|plum/, "#B46BE0"], [/pink|rose|orchid|coral/, "#E394CF"]];
const colorOf = (name) => { const n = name.toLowerCase(); for (const [re, c] of COLORS) if (re.test(n)) return c; return PALETTE[hash(n) % PALETTE.length]; };

function classify(x) {
  const n = `${x.name} ${x.species || ""}`.toLowerCase();
  if (x.kind === "plant" || /plant|fern|anubias|moss|sword|crypt|val\b|vallis|stem|wisteria|hornwort|rotala|ludwigia|bucephalandra|lily|sagittaria|frogbit|duckweed|marimo/.test(n)) return { t: "plant", n };
  if (/shrimp|crayfish|crab|caridina|neocaridina/.test(n)) return { t: "shrimp" };
  if (/snail|nerite|mystery|ramshorn|trumpet/.test(n)) return { t: "snail" };
  if (/pleco|plec\b|ancistrus|otocinclus|oto\b|loach|kuhli|cory|catfish|bristlenose|hillstream|whiptail|synodontis/.test(n)) return { t: "bottom", long: /pleco|ancistrus|kuhli|loach|whiptail/.test(n), size: /pleco|synodontis/.test(n) ? 17 : /cory|oto|hillstream/.test(n) ? 9 : 12 };
  const big = /angel|oscar|discus|gourami|cichlid|goldfish|koi|severum|arowana|ram\b|kribensis|rainbow|shark|barb\b|bolivian/.test(n);
  const tiny = /neon|ember|chili|rasbora|tetra|endler|guppy|danio|minnow|pea puffer|celestial/.test(n);
  return { t: "fish", size: big ? 17 : tiny ? 9 : 12, tall: /angel|discus|betta/.test(n), tail: /betta|guppy|goldfish/.test(n), stripe: /neon|cardinal|tetra|rummy|ember/.test(n) };
}

function fish(c, color, x, y, flip, delay, dur, dx) {
  const s = c.size, h = c.tall ? s * 0.8 : s * 0.46, tail = c.tail ? s * 1.1 : s * 0.7;
  const dark = "#1d1028";
  const body = `<ellipse rx="${s}" ry="${h}" fill="${color}"/>${c.stripe ? `<path d="M${-s * 0.7} 0 H${s * 0.7}" stroke="#fff" stroke-opacity=".55" stroke-width="${Math.max(1, s * 0.16)}" stroke-linecap="round"/>` : ""}<path d="M${s * 0.85} 0 L${s + tail} ${-h * (c.tail ? 1.3 : 0.9)} L${s + tail} ${h * (c.tail ? 1.3 : 0.9)} Z" fill="${color}" opacity=".85"/>${c.tall ? `<path d="M${-s * 0.1} ${-h} L${s * 0.3} ${-h * 1.5} L${s * 0.5} ${-h * 0.9} Z" fill="${color}" opacity=".8"/>` : `<path d="M${-s * 0.1} ${-h * 0.9} Q${s * 0.2} ${-h * 1.5} ${s * 0.45} ${-h * 0.8} Z" fill="${color}" opacity=".8"/>`}<circle cx="${-s * 0.55}" cy="${-h * 0.15}" r="${Math.max(1.1, s * 0.1)}" fill="${dark}"/>`;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -1 : 1} 1)" opacity=".92"><g class="swim" style="--dx:${dx}px;--dur:${dur}s;--delay:-${delay}s">${body}</g></g>`;
}
function bottomFish(c, color, x, y, flip, delay, dur, dx) {
  const s = c.size, L = c.long ? s * 1.8 : s;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -1 : 1} 1)"><g class="swim" style="--dx:${dx * 0.5}px;--dur:${dur * 1.6}s;--delay:-${delay}s"><ellipse rx="${L}" ry="${s * 0.34}" fill="${color}"/><path d="M${L * 0.8} 0 L${L + s * 0.5} ${-s * 0.3} L${L + s * 0.5} ${s * 0.3} Z" fill="${color}" opacity=".85"/><circle cx="${-L * 0.6}" cy="${-s * 0.12}" r="1.3" fill="#1d1028"/></g></g>`;
}
const shrimp = (x, y, color) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path d="M-7 0 Q-6 -6 1 -5 Q7 -4 7 2 Q3 -1 -1 1 Z" fill="${color}"/><path d="M-7 0 L-11 3" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/></g>`;
const snail = (x, y, color) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse cx="1" cy="1" rx="8" ry="2.6" fill="#8b7b6b"/><circle cx="1" cy="-3" r="5.5" fill="${color}"/><circle cx="1" cy="-3" r="2.4" fill="none" stroke="#1d1028" stroke-opacity=".35"/></g>`;

function plant(x, name, qty, r, base) {
  const h = /val|stem|wisteria|hornwort|rotala|ludwigia|sword|sagittaria/.test(name) ? 70 + r() * 40 : /moss|carpet|marimo|monte/.test(name) ? 12 + r() * 6 : /fern|anubias|crypt|bucephalandra/.test(name) ? 30 + r() * 16 : 44 + r() * 24;
  const g = ["#86A845", "#6F9A3C", "#9BBF55", "#5E8C3A"][hash(name) % 4], n = Math.min(8, 3 + Math.ceil(qty / 2));
  let d = "";
  if (/moss|carpet|marimo/.test(name)) return `<g class="sway" style="--d:${(r() * 3).toFixed(1)}s"><ellipse cx="${x}" cy="${base - 4}" rx="${14 + qty * 2}" ry="8" fill="${g}" opacity=".9"/></g>`;
  for (let i = 0; i < n; i++) {
    const ox = (i - n / 2) * (5 + r() * 3), top = h * (0.6 + r() * 0.5), lean = (r() - 0.5) * 22, w = /sword|anubias|crypt|fern/.test(name) ? 6 : 2.4;
    d += `<path d="M${x + ox} ${base} Q${x + ox + lean * 0.3} ${base - top * 0.5} ${x + ox + lean} ${base - top}" fill="none" stroke="${g}" stroke-width="${w}" stroke-linecap="round" opacity="${0.78 + r() * 0.2}"/>`;
  }
  return `<g class="sway" style="--d:${(r() * 3).toFixed(1)}s">${d}</g>`;
}

function build(W, items) {
  const parts = [], plants = items.filter((i) => i.c.t === "plant"), animals = items.filter((i) => i.c.t !== "plant");
  const px = (r, margin = 24) => margin + r() * (W - margin * 2);
  plants.slice(0, 10).forEach((p) => { const r = rng(hash(p.x.id)); const n = Math.min(3, 1 + Math.floor(p.x.quantity / 3)); for (let k = 0; k < n; k++) parts.push(plant(px(r), p.c.n, p.x.quantity, r, 247)); });
  let budget = 30;
  animals.forEach((a) => {
    const r = rng(hash(a.x.id)), color = colorOf(a.x.name), n = Math.min(a.x.quantity || 1, 8, budget);
    budget -= n;
    for (let k = 0; k < n; k++) {
      const x = px(r, 40), flip = r() > 0.5, delay = r() * 12, dur = 9 + r() * 9, dx = 10 + r() * 18;
      if (a.c.t === "fish") parts.push(fish(a.c, color, x, 128 + r() * 84, flip, delay, dur, dx));
      else if (a.c.t === "bottom") parts.push(bottomFish(a.c, color === "#EDE6F2" ? "#C9B7DA" : color, x, 232 + r() * 8, flip, delay, dur, dx));
      else if (a.c.t === "shrimp") parts.push(shrimp(x, 238 + r() * 7, color));
      else parts.push(snail(x, 239 + r() * 6, color));
    }
  });
  return parts.join("");
}

export function layer(state, tank) {
  if (!tank) return "";
  const items = state.livestock.filter((x) => x.tank_id === tank.id && x.is_active && x.quantity > 0).map((x) => ({ x, c: classify(x) }));
  if (!items.length) return "";
  const mk = (W, cls) => `<svg class="scene live ${cls}" viewBox="0 0 ${W} 250" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${build(W, items)}</svg>`;
  return mk(390, "narrow") + mk(1170, "wide");
}
