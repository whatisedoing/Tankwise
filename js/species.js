// Curated care guide. Figures are general hobby guidance for healthy, captive-bred stock, not hard limits:
// ranges are where the species is usually comfortable. Temperatures are in C, hardness in dGH, size in inches.
const F = (id, name, sci, minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes) =>
  ({ id, name, sci, kind: "fish", minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes });
const I = (id, name, sci, minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes) =>
  ({ id, name, sci, kind: "invert", minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes });
const P = (id, name, sci, light, co2, grow, place, t, ph, gh, notes) =>
  ({ id, name, sci, kind: "plant", light, co2, grow, place, t, ph, gh, notes });

export const SPECIES = [
  F("neon-tetra", "Neon tetra", "Paracheirodon innesi", 10, 1.5, [21, 26], [6.0, 7.5], [2, 10], 8, "Peaceful", "Mid", "Micro pellets, flakes, frozen", "Keep in a school of 8 or more. Do best in a settled, stable tank."),
  F("cardinal-tetra", "Cardinal tetra", "Paracheirodon axelrodi", 15, 2, [24, 28], [5.5, 7.5], [1, 10], 8, "Peaceful", "Mid", "Micro pellets, flakes, frozen", "Prefers warmer, softer water than neons. Schooling fish, 8 or more."),
  F("ember-tetra", "Ember tetra", "Hyphessobrycon amandae", 5, 0.8, [23, 28], [5.5, 7.5], [1, 8], 8, "Peaceful", "Mid", "Micro pellets, baby brine shrimp", "Tiny and shy. Avoid boisterous tank mates. School of 8 or more."),
  F("rummynose", "Rummynose tetra", "Hemigrammus rhodostomus", 20, 2, [24, 28], [5.5, 7.0], [1, 8], 8, "Peaceful", "Mid", "Small pellets, flakes, frozen", "Sensitive to poor water and temperature swings. Often used as a health indicator."),
  F("harlequin-rasbora", "Harlequin rasbora", "Trigonostigma heteromorpha", 10, 2, [22, 27], [6.0, 7.5], [2, 12], 8, "Peaceful", "Mid", "Flakes, micro pellets, frozen", "A hardy beginner schooling fish. Keep 8 or more."),
  F("chili-rasbora", "Chili rasbora", "Boraras brigittae", 5, 0.8, [23, 28], [5.0, 7.0], [1, 8], 8, "Peaceful", "Mid", "Micro foods, baby brine shrimp", "Very small. Best with similarly tiny, calm tank mates and soft, stable water."),
  F("celestial-pearl-danio", "Celestial pearl danio", "Danio margaritatus", 10, 1, [22, 26], [6.5, 7.5], [5, 15], 6, "Peaceful", "Mid-top", "Micro pellets, frozen", "Shy at first. Likes plants and cooler room-temperature tanks."),
  F("zebra-danio", "Zebra danio", "Danio rerio", 10, 2, [18, 26], [6.5, 7.5], [5, 15], 6, "Active, can nip", "Top", "Flakes, small pellets", "Very hardy and fast. Can harass long-finned fish."),
  F("cherry-barb", "Cherry barb", "Pethia titteya", 20, 2, [22, 27], [6.0, 7.5], [5, 12], 6, "Peaceful", "Mid", "Flakes, pellets, frozen", "Calm, and one of the gentler barbs. Males colour up with females present."),
  F("panda-cory", "Panda cory", "Corydoras panda", 15, 2, [20, 25], [6.0, 7.5], [2, 12], 6, "Peaceful", "Bottom", "Sinking pellets, wafers, frozen", "Needs a smooth sand or fine gravel bottom. Keep 6 or more."),
  F("bronze-cory", "Bronze cory", "Corydoras aeneus", 15, 2.5, [22, 26], [6.0, 7.8], [2, 15], 6, "Peaceful", "Bottom", "Sinking pellets, wafers", "Hardy and a good first cory. Keep 6 or more."),
  F("pygmy-cory", "Pygmy cory", "Corydoras pygmaeus", 10, 1, [22, 26], [6.0, 7.5], [2, 12], 8, "Peaceful", "Mid-bottom", "Micro pellets, frozen", "Swims mid-tank as well as on the bottom. Tiny, so keep with gentle fish."),
  F("kuhli-loach", "Kuhli loach", "Pangio kuhlii", 20, 4, [24, 30], [5.5, 7.0], [2, 10], 5, "Peaceful, shy", "Bottom", "Sinking pellets, frozen, live", "Nocturnal, hides a lot. Needs a lid and secure intakes. Keep 5 or more."),
  F("otocinclus", "Otocinclus", "Otocinclus spp.", 10, 1.5, [22, 26], [6.5, 7.5], [3, 12], 4, "Peaceful", "Mid-bottom", "Algae and biofilm, blanched veg, wafers", "Sensitive when newly imported. Add to a mature tank with some algae and keep 4 or more."),
  F("bristlenose-pleco", "Bristlenose pleco", "Ancistrus spp.", 25, 5, [22, 27], [6.5, 7.5], [5, 15], 1, "Peaceful", "Bottom", "Algae wafers, blanched veg, driftwood", "Provide driftwood and caves. Males can squabble over territory."),
  F("betta", "Betta (male)", "Betta splendens", 5, 2.5, [24, 28], [6.0, 7.5], [3, 12], 1, "Territorial with other bettas", "Top", "Betta pellets, frozen, live", "Keep one male per tank. Prefers gentle flow and a lid with warm air above the surface."),
  F("guppy", "Guppy", "Poecilia reticulata", 10, 2, [22, 28], [7.0, 8.0], [8, 20], 3, "Peaceful", "Top-mid", "Flakes, small pellets", "Breeds readily, so plan for fry. Do better in harder, alkaline water."),
  F("platy", "Platy", "Xiphophorus maculatus", 15, 2.5, [20, 26], [7.0, 8.2], [10, 25], 3, "Peaceful", "Mid", "Flakes, pellets, veg", "Hardy livebearer that breeds easily. Likes hard, alkaline water."),
  F("swordtail", "Swordtail", "Xiphophorus hellerii", 25, 4, [22, 26], [7.0, 8.2], [10, 25], 3, "Peaceful, males can squabble", "Mid-top", "Flakes, pellets, veg", "Active and a good jumper, so keep a lid on. Prefers hard water."),
  F("molly", "Molly", "Poecilia sphenops", 20, 4, [23, 28], [7.0, 8.5], [10, 25], 3, "Peaceful", "Mid", "Flakes, algae, veg", "Needs hard, alkaline water. Soft water leaves them prone to problems."),
  F("honey-gourami", "Honey gourami", "Trichogaster chuna", 10, 2, [22, 28], [6.0, 7.5], [4, 15], 1, "Peaceful", "Top-mid", "Small pellets, flakes, frozen", "A calm centrepiece fish. Likes floating plants and gentle flow."),
  F("sparkling-gourami", "Sparkling gourami", "Trichopsis pumila", 5, 1.5, [22, 28], [6.0, 7.5], [5, 12], 1, "Peaceful, shy", "Mid-top", "Micro foods, frozen", "Makes soft clicking sounds. Needs gentle flow and floating cover."),
  F("dwarf-gourami", "Dwarf gourami", "Trichogaster lalius", 20, 3, [23, 28], [6.0, 7.5], [5, 15], 1, "Peaceful, males can be pushy", "Top-mid", "Flakes, pellets, frozen", "Often carries disease from commercial breeding, so buy from a good source and quarantine."),
  F("german-blue-ram", "German blue ram", "Mikrogeophagus ramirezi", 20, 2.5, [26, 30], [5.0, 7.0], [2, 12], 2, "Peaceful, pairs can be territorial", "Bottom-mid", "Small pellets, frozen, live", "Warm, clean and stable water. Often fragile, so choose healthy stock."),
  F("pea-puffer", "Pea puffer", "Carinotetraodon travancoricus", 5, 1, [24, 28], [6.5, 7.5], [5, 15], 1, "Semi-aggressive", "Mid", "Live and frozen foods, small snails", "Will nip fins. Best in a heavily planted species tank. Needs live or frozen food."),
  I("amano-shrimp", "Amano shrimp", "Caridina multidentata", 10, 2, [20, 27], [6.5, 7.8], [4, 15], 4, "Peaceful", "All", "Algae, biofilm, wafers", "Great algae eaters. Breeding needs brackish water for the larvae."),
  I("cherry-shrimp", "Cherry shrimp", "Neocaridina davidi", 5, 1.2, [18, 28], [6.5, 8.0], [6, 12], 6, "Peaceful", "All", "Biofilm, algae, shrimp food", "Breeds readily in freshwater. Sensitive to copper and sudden water changes."),
  I("nerite-snail", "Nerite snail", "Neritina spp.", 5, 1, [21, 27], [7.0, 8.5], [8, 18], 1, "Peaceful", "All", "Algae, biofilm", "Strong algae eater. Needs minerals for the shell and a tight lid. Eggs will not hatch in freshwater."),
  I("mystery-snail", "Mystery snail", "Pomacea bridgesii", 5, 2, [18, 28], [7.0, 8.0], [8, 18], 1, "Peaceful", "All", "Algae, blanched veg, wafers", "Needs minerals for the shell. Lays eggs above the waterline, so keep a gap under the lid."),
  P("java-fern", "Java fern", "Microsorum pteropus", "Low", "Not needed", "Slow", "Attach to wood or rock", [18, 28], [6.0, 7.5], [3, 15], "Do not bury the rhizome. Tie or glue it to hardscape."),
  P("anubias", "Anubias", "Anubias barteri var. nana", "Low", "Not needed", "Very slow", "Attach to wood or rock", [20, 28], [6.0, 7.5], [3, 15], "Do not bury the rhizome. Bright light invites algae on the leaves."),
  P("java-moss", "Java moss", "Taxiphyllum barbieri", "Low-medium", "Not needed", "Medium", "Anywhere, tie to hardscape", [18, 28], [5.5, 8.0], [3, 15], "A hardy carpet or cover for fry and shrimp. Trim to keep it tidy."),
  P("amazon-sword", "Amazon sword", "Echinodorus amazonicus", "Medium", "Helpful", "Medium", "Background, rooted", [20, 28], [6.5, 7.5], [3, 12], "A heavy root feeder. Use root tabs in inert substrate."),
  P("crypt-wendtii", "Cryptocoryne wendtii", "Cryptocoryne wendtii", "Low-medium", "Not needed", "Slow", "Midground, rooted", [22, 28], [6.0, 7.5], [3, 12], "May melt back after a move, then regrow. Use root tabs."),
  P("vallisneria", "Vallisneria", "Vallisneria spiralis", "Low-medium", "Not needed", "Fast", "Background, rooted", [18, 28], [6.5, 8.0], [5, 15], "Spreads by runners. Handles hard water well."),
  P("anacharis", "Anacharis (Egeria)", "Egeria densa", "Medium", "Not needed", "Fast", "Background or floating stems", [15, 26], [6.5, 7.5], [3, 12], "Fast nutrient sponge that helps against algae. Trim often."),
  P("hornwort", "Hornwort", "Ceratophyllum demersum", "Low-medium", "Not needed", "Fast", "Floating or planted stems", [15, 28], [6.0, 7.5], [3, 15], "Drops needles in some tanks. A strong nutrient sponge."),
  P("water-wisteria", "Water wisteria", "Hygrophila difformis", "Medium", "Helpful", "Fast", "Background stems", [20, 28], [6.0, 7.5], [3, 12], "Easy stem plant. Leaf shape changes with light and CO2."),
  P("rotala", "Rotala rotundifolia", "Rotala rotundifolia", "Medium-high", "Helpful", "Fast", "Background stems", [20, 28], [6.0, 7.5], [2, 12], "Turns red in strong light. Does best with regular feeding."),
  P("dwarf-sag", "Dwarf sagittaria", "Sagittaria subulata", "Low-medium", "Not needed", "Medium", "Foreground, rooted", [18, 28], [6.5, 8.0], [3, 15], "Forms a grassy carpet by runners. Easy in most tanks."),
  P("monte-carlo", "Monte Carlo", "Micranthemum tweediei", "Medium-high", "Helpful", "Medium", "Foreground carpet", [20, 28], [6.0, 7.5], [2, 12], "Carpets best with strong light and CO2. Harder to keep without them."),
  P("amazon-frogbit", "Amazon frogbit", "Limnobium laevigatum", "Low-medium", "Not needed", "Fast", "Floating", [18, 28], [6.0, 7.5], [3, 15], "Floating plant that shades the tank and soaks up nutrients. Keep leaf tops dry."),
  P("red-root-floater", "Red root floater", "Phyllanthus fluitans", "Medium-high", "Not needed", "Fast", "Floating", [22, 30], [5.5, 7.5], [2, 10], "Turns red in bright light. Likes soft, nutrient-rich water."),
  P("bucephalandra", "Bucephalandra", "Bucephalandra spp.", "Low-medium", "Not needed", "Very slow", "Attach to wood or rock", [22, 28], [6.0, 7.5], [3, 12], "Slow, rewarding and easy to attach. Gets algae if lit too hard."),
  P("marimo", "Marimo moss ball", "Aegagropila linnaei", "Low", "Not needed", "Very slow", "Anywhere", [15, 26], [6.5, 8.0], [3, 15], "Roll occasionally so it stays round. Dislikes high heat."),
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export const byId = (id) => SPECIES.find((s) => s.id === id) || null;

// Best guess at which guide entry a logged animal or plant matches, from its name and species.
export function match(item) {
  const names = [norm(item.name), norm(item.species)].filter(Boolean);
  if (!names.length) return null;
  const kinds = item.kind === "plant" ? ["plant"] : ["fish", "invert"];
  const pool = SPECIES.filter((s) => kinds.includes(s.kind) || item.kind === "other");
  for (const n of names) { const exact = pool.find((s) => norm(s.name) === n || norm(s.sci) === n); if (exact) return exact; }
  for (const n of names) {
    const hit = pool.find((s) => {
      const sn = norm(s.name), sci = norm(s.sci), genus = sci.split(" ")[0];
      return n.includes(sn) || sn.includes(n) || (n.length > 4 && (sci.includes(n) || n.includes(sci))) || (genus.length > 4 && n === genus);
    });
    if (hit) return hit;
  }
  return null;
}

export function search(q, kinds) {
  const n = norm(q);
  return SPECIES.filter((s) => (!kinds || kinds.includes(s.kind)) && (!n || norm(s.name).includes(n) || norm(s.sci).includes(n)));
}
