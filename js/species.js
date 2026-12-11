// Species guide data.
// BASE: entries written from general hobby knowledge (unchecked), except those listed in V and N, whose care figures were read
// off Seriously Fish species pages on 2026-12-11 and are marked "Source-checked". INDEX: names from your two lists, no care figures yet.
// Temperatures are in C, hardness in dGH, size in inches, tank size in US gallons.
import { FISH_INDEX, PLANT_INDEX } from "./speciesindex.js";

const F = (id, name, sci, minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes) =>
  ({ id, name, sci, kind: "fish", minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes });
const I = (id, name, sci, minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes) =>
  ({ id, name, sci, kind: "invert", minGal, sizeIn, t, ph, gh, group, temper, level, diet, notes });
const P = (id, name, sci, light, co2, grow, place, t, ph, gh, notes) =>
  ({ id, name, sci, kind: "plant", light, co2, grow, place, t, ph, gh, notes });

const BASE = [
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


// id: [Seriously Fish slug, min US gal, adult mm (SL), tempLo, tempHi, phLo, phHi, ghLo, ghHi, group, temperament or null, note]
const V = {
  "neon-tetra": ["paracheirodon-innesi", 14, 30, 21, 25, 4.0, 7.5, 1, 12, 8, "Peaceful"],
  "cardinal-tetra": ["paracheirodon-axelrodi", 14, 35, 23, 29, 3.5, 7.5, 1, 12, 8, "Peaceful"],
  "ember-tetra": ["hyphessobrycon-amandae", 11, 20, 20, 28, 5.0, 7.0, 1, 10, 8, "Very peaceful"],
  "rummynose": ["hemigrammus-rhodostomus", null, 50, 24, 27, 5.5, 7.0, 2, 15, 10, "Peaceful", "The page gives a minimum tank length of 90 cm instead of a volume."],
  "harlequin-rasbora": ["trigonostigma-heteromorpha", 14, 45, 21, 28, 5.0, 7.5, 1, 12, 8, "Very peaceful"],
  "chili-rasbora": ["boraras-brigittae", 11, 20, 20, 28, 4.0, 7.0, 1, 10, 8, "Very peaceful and timid"],
  "celestial-pearl-danio": ["danio-margaritatus", 11, 21, 20, 26, 6.5, 7.5, 5, 15, 20, "Timid; dominant males can be combative", "The page advises 20 or more."],
  "zebra-danio": ["danio-rerio", 21, 50, 18, 25, 6.0, 8.0, 5, 20, 8, "Very peaceful"],
  "cherry-barb": ["puntius-titteya", 14, 50, 20, 27, 6.0, 8.0, 2, 20, 6, "Very peaceful"],
  "panda-cory": ["corydoras-panda", 11, 50, 22, 25, 6.0, 7.4, 1, 12, null, null, "Listed on Seriously Fish as Hoplisoma panda. The page gives no group size, so the group figure is a general guide."],
  "bronze-cory": ["corydoras-aeneus", 19, 75, 21, 27, 6.0, 8.0, 2, 15, 4, "Peaceful"],
  "pygmy-cory": ["corydoras-pygmaeus", 11, 30, 22, 26, 6.4, 7.4, 0, 8, 6, "Peaceful"],
  "kuhli-loach": ["pangio-semicincta", 14, 100, 21, 26, 3.5, 7.0, 0, 8, 5, "Peaceful", "Seriously Fish files kuhli loach under Pangio semicincta."],
  "otocinclus": ["otocinclus-macrospilus", 11, 35, 21, 26, 5.5, 7.5, 1, 12, 6, null, "The linked page is for Otocinclus macrospilus. Other otos differ a little."],
  "betta": ["betta-splendens", 11, 70, 22, 30, 6.0, 8.0, 1, 15, 1, "Aggressive to rivals"],
  "guppy": ["poecilia-reticulata", 11, 60, 17, 28, 7.0, 8.5, 8, 30, null, "Very peaceful", "The page gives no minimum group size, so the group figure is a general guide."],
  "platy": ["xiphophorus-maculatus", 14, 50, 20, 26, 7.0, 8.2, 10, 30, null, "Very peaceful", "The page gives no minimum group size, so the group figure is a general guide."],
  "swordtail": ["xiphophorus-hellerii", 29, 140, 16, 28, 7.0, 8.0, 10, 25, null, null, "The page gives no temperament rating. Males form hierarchies."],
  "molly": ["poecilia-sphenops", 21, 80, 21, 28, 7.0, 8.5, 15, 30, null, "Peaceful"],
  "honey-gourami": ["trichogaster-chuna", 14, 55, 22, 27, 6.0, 7.5, 2, 15, 4, "Peaceful but slow; easily intimidated"],
  "sparkling-gourami": ["trichopsis-pumila", 11, 40, 22, 28, 5.0, 7.5, 1, 12, 1, null, "The page suggests a pair or small group and gives no temperament rating."],
  "dwarf-gourami": ["trichogaster-lalius", 15, 88, 22, 27, 6.0, 7.5, 2, 18, 1, "Shy and territorial", "The page advises against groups."],
  "german-blue-ram": ["mikrogeophagus-ramirezi", 14, 40, 27, 30, 4.0, 7.0, 1, 10, 2, null, "Tank size is for a single pair. The page gives no temperament rating."],
  "pea-puffer": ["carinotetraodon-travancoricus", 3, 25, 22, 28, 6.8, 8.0, 5, 25, 1, "Not for community tanks; nips slow or long-finned fish", "Seriously Fish calls this the dwarf puffer. About 2-3 US gal per fish."],
};

// New entries read from Seriously Fish pages. [id, name, sci, slug, gal, mm, tLo, tHi, phLo, phHi, ghLo, ghHi, group, temperament, diet, note]
const N = [
  ["angelfish", "Angelfish", "Pterophyllum scalare", "pterophyllum-scalare", 53, 150, 24, 30, 6.0, 7.4, 0, 15, 4, "Peaceful, but may squabble with its own kind and eat small fish", "Omnivore: flake, pellet, live and frozen foods", "The page advises small groups."],
  ["oscar", "Oscar", "Astronotus ocellatus", "astronotus-ocellatus", 143, 350, 20, 28, 6.0, 7.5, 5, 20, 1, "Predatory; best kept as a pair", "Omnivore preferring meaty foods; pellets as the staple", ""],
  ["kribensis", "Kribensis", "Pelvicachromis pulcher", "pelvicachromis-pulcher", 19, 100, 24, 27, 5.0, 7.5, 0, 12, 2, "Shy, very territorial when breeding", "Cichlid pellets plus live and frozen foods", "Tank size is for a single pair."],
  ["clown-loach", "Clown loach", "Chromobotia macracanthus", "chromobotia-macracanthus", 171, 400, 24, 30, 5.0, 7.0, 1, 12, 5, "Not especially aggressive, but can intimidate smaller fish", "Mainly carnivorous; also eats soft-leaved plants", "The page prefers 10 or more."],
  ["tiger-barb", "Tiger barb", "Puntigrus tetrazona", "puntius-tetrazona", 19, 60, 20, 26, 5.0, 8.0, 1, 20, 8, "Territorial and boisterous; fin-biting when crowded or under-stocked", "Omnivore: invertebrates, plants, flakes", ""],
  ["white-cloud", "White cloud mountain minnow", "Tanichthys albonubes", "tanichthys-albonubes", 14, 40, 14, 22, 6.0, 8.5, 5, 20, 10, "Very peaceful", "Live, frozen and flake foods", "Prefers cooler water than most tropical fish."],
  ["black-skirt-tetra", "Black skirt tetra", "Gymnocorymbus ternetzi", "gymnocorymbus-ternetzi", 18, 60, 20, 26, 6.0, 7.0, 5, 20, 12, "Generally peaceful and lively, with a fin-nipping reputation", "Omnivore: flakes, granules, live and frozen foods", "Seriously Fish calls it the black widow tetra."],
  ["glowlight-tetra", "Glowlight tetra", "Hemigrammus erythrozonus", "hemigrammus-erythrozonus", 18, 40, 24, 28, 5.5, 7.5, 2, 15, 6, "Lively, colourful and peaceful", "Accepts nearly any food; live or frozen preferred", "The page prefers 10 or more."],
  ["lemon-tetra", "Lemon tetra", "Hyphessobrycon pulchripinnis", "hyphessobrycon-pulchripinnis", 19, 40, 20, 28, 5.0, 7.5, 1, 12, 8, "Very peaceful", "Omnivorous; varied foods like bloodworm and daphnia", ""],
  ["black-neon-tetra", "Black neon tetra", "Hyphessobrycon herbertaxelrodi", "hyphessobrycon-herbertaxelrodi", 19, 35, 20, 28, 5.0, 7.5, 1, 12, 8, "Very peaceful", "Omnivore: small invertebrates, algae, flakes", ""],
  ["bleeding-heart-tetra", "Bleeding heart tetra", "Megalamphodus erythrostigma", "hyphessobrycon-erythrostigma", 21, 60, 21, 28, 4.0, 7.5, 1, 12, 8, "Generally peaceful; adult males mildly territorial", "Opportunistic omnivore: live, frozen, dried foods", "Listed on Seriously Fish as Megalamphodus erythrostigma."],
  ["congo-tetra", "Congo tetra", "Phenacogrammus interruptus", "phenacogrammus-interruptus", 29, 80, 23, 28, 6.0, 7.5, 3, 18, 6, "Peaceful, though it may scare shy species", "Omnivore; live and frozen foods recommended", "The page asks for a mixed-sex shoal in numbers but gives no minimum."],
  ["endlers-livebearer", "Endler's livebearer", "Poecilia wingei", "poecilia-wingei", 11, 25, 24, 30, 7.0, 8.5, 15, 35, 3, "Peaceful; females may be territorial", "Omnivore: most foods plus vegetation", "The page gives no minimum group size."],
  ["boesemans-rainbowfish", "Boeseman's rainbowfish", "Melanotaenia boesemani", "melanotaenia-boesemani", 29, 110, 27, 30, 7.0, 8.0, 10, 20, 6, "Peaceful, but can disturb smaller or slow fish", "Accepts dried, frozen and live foods", ""],
  ["pearl-gourami", "Pearl gourami", "Trichopodus leerii", "trichopodus-leerii", 21, 120, 24, 30, 5.5, 8.0, 2, 30, 1, "Peaceful", "Unfussy; accepts nearly all foods", ""],
  ["rainbow-shark", "Rainbow shark", "Epalzeorhynchos frenatum", "epalzeorhynchos-frenatum", 64, 150, 20, 26, 6.5, 8.0, 2, 15, 1, "Territorial, more so as it grows", "Algae, crustaceans, insect larvae, frozen foods", "The page says it is probably solitary and usually best kept singly."],
  ["yoyo-loach", "Yo-yo loach", "Botia almorhae", "botia-almorhae", 64, 160, 19, 27.5, 6.0, 7.5, 2, 12, 5, "Peaceful, though it may intimidate much smaller fish", "Mostly carnivorous; varied foods plus vegetables", "The page prefers 10 or more."],
  ["cockatoo-apistogramma", "Cockatoo apistogramma", "Apistogramma cacatuoides", "apistogramma-cacatuoides", 14, 75, 22, 29, 5.0, 6.0, 0, 15, 1, "Captive-raised fish suit community tanks; wild fish do best alone or with small dither fish", "Mainly carnivorous", "Size shown is the male; females reach about 50 mm."],
  ["apistogramma-macmasteri", "Apistogramma macmasteri", "Apistogramma macmasteri", "apistogramma-macmasteri", 11, 55, 24, 28, 5.5, 7.0, 0, 5, 1, "Best kept as a pair; wild fish do best with dither fish", "Mostly carnivorous", "Size shown is the male; females reach about 40 mm."],
  ["bolivian-ram", "Bolivian ram", "Mikrogeophagus altispinosus", "mikrogeophagus-altispinosus", 48, 80, 24, 28, 6.0, 7.5, 1, 10, 6, "Poor competitor; males turn aggressive when space is tight", "Substrate sifter: live, frozen and sinking dried foods", "The page asks for a tank 120 cm or longer for a group."],
  ["yellow-lab", "Yellow lab", "Labidochromis caeruleus", "labidochromis-caeruleus", 41, 100, 24, 28, 7.7, 8.6, 10, 25, 1, "Relatively peaceful for a mbuna", "Mostly plant foods with live or frozen extras", "Needs hard, alkaline water."],
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const slug = (s) => norm(s).replace(/ /g, "-");
const SF_DATE = "2026-12-11";

function applyVerified() {
  for (const e of BASE) {
    const v = V[e.id];
    if (!v) { e.checked = null; continue; }
    const [sf, gal, mm, tl, th, pl, ph, gl, gh, grp, temper, note] = v;
    e.sf = sf; e.minGal = gal; e.sizeIn = +(mm / 25.4).toFixed(1); e.t = [tl, th]; e.ph = [pl, ph]; e.gh = [gl, gh];
    if (grp != null) e.group = grp;
    if (temper) e.temper = temper;
    e.checked = "Seriously Fish"; e.checkedOn = SF_DATE; e.srcNote = note || "";
  }
  for (const n of N) {
    const [id, name, sci, sf, gal, mm, tl, th, pl, ph, gl, gh, grp, temper, diet, note] = n;
    BASE.push({ id, name, sci, kind: "fish", minGal: gal, sizeIn: +(mm / 25.4).toFixed(1), t: [tl, th], ph: [pl, ph], gh: [gl, gh], group: grp, temper, level: "", diet, notes: "", sf, checked: "Seriously Fish", checkedOn: SF_DATE, srcNote: note });
  }
}
applyVerified();

// Names from the two lists that are not already a guide entry.
function buildIndex() {
  const seen = new Set();
  const key = (s) => norm(s);
  const bin = (s) => norm(s).split(" ").slice(0, 2).join(" ");
  for (const e of BASE) { seen.add(key(e.name)); seen.add(key(e.sci)); seen.add(bin(e.sci)); }
  const extra = { "Pethia titteya": 1, "Puntius titteya": 1, "Puntius tetrazona": 1, "Hemigrammus rhodostomus": 1, "Petitella rhodostoma": 1, "Corydoras panda": 1, "Hoplisoma panda": 1, "Pangio kuhlii": 1, "Danio rerio": 1, "Hyphessobrycon erythrostigma": 1, "Betta splendens": 1, "Otocinclus macrospilus": 1 };
  for (const k of Object.keys(extra)) seen.add(norm(k));
  const out = [], ids = new Set(BASE.map((b) => b.id));
  const add = (kind, [name, sci, aka, listed]) => {
    if (seen.has(key(name)) || (sci && /^[A-Za-z]+ [a-z]+$/.test(sci) && seen.has(bin(sci)))) return;
    seen.add(key(name)); if (sci) seen.add(bin(sci));
    let id = slug(name) || slug(sci), n = 2; const base = id;
    while (ids.has(id)) id = base + "-" + n++;
    ids.add(id);
    out.push({ id, name, sci: sci || "", aka: aka || [], kind, minGal: null, sizeIn: null, t: null, ph: null, gh: null, group: null, temper: "", level: "", diet: "", notes: "", checked: null, listed, light: "", co2: "", grow: "", place: "" });
  };
  for (const r of PLANT_INDEX) add("plant", r);
  for (const r of FISH_INDEX) add("fish", r);
  return out;
}
const INDEX = buildIndex();
const BASE_ALL = [...BASE, ...INDEX];

// Your own changes, merged over the data above. rows come from the aq_species_edits table.
let EDITS = new Map();
export const SPECIES = [];
function rebuild() {
  SPECIES.length = 0;
  for (const b of BASE_ALL) {
    const ed = EDITS.get(b.id);
    SPECIES.push(ed ? { ...b, ...ed.data, id: b.id, edited: true } : { ...b });
  }
  for (const [id, ed] of EDITS) if (id.startsWith("custom-")) SPECIES.push({ ...ed.data, id, custom: true, edited: true, aka: ed.data.aka || [] });
  SPECIES.sort((a, b) => a.name.localeCompare(b.name));
}
export function setEdits(rows) { EDITS = new Map((rows || []).map((r) => [r.species_id, r])); rebuild(); }
export const baseOf = (id) => BASE_ALL.find((b) => b.id === id) || null;
export const hasData = (s) => !!(s && s.t && s.ph && s.gh);
rebuild();

export const byId = (id) => SPECIES.find((s) => s.id === id) || null;

// Best guess at which guide entry a logged animal or plant matches, from its name and species.
export function match(item) {
  const names = [norm(item.name), norm(item.species)].filter(Boolean);
  if (!names.length) return null;
  const kinds = item.kind === "plant" ? ["plant"] : ["fish", "invert"];
  const pool = SPECIES.filter((s) => kinds.includes(s.kind) || item.kind === "other");
  const akas = (s) => (s.aka || []).map(norm);
  for (const n of names) { const exact = pool.find((s) => norm(s.name) === n || norm(s.sci) === n || akas(s).includes(n)); if (exact) return exact; }
  const withData = pool.filter(hasData);
  for (const group of [withData, pool]) for (const n of names) {
    const hit = group.find((s) => {
      const sn = norm(s.name), sci = norm(s.sci), genus = sci.split(" ")[0];
      return (sn.length > 3 && (n.includes(sn) || sn.includes(n))) || (n.length > 4 && sci && (sci.includes(n) || n.includes(sci))) || (genus.length > 4 && n === genus);
    });
    if (hit) return hit;
  }
  return null;
}

export function search(q, kinds) {
  const n = norm(q);
  return SPECIES.filter((s) => (!kinds || kinds.includes(s.kind)) && (!n || norm(s.name).includes(n) || norm(s.sci).includes(n) || (s.aka || []).some((a) => norm(a).includes(n))));
}

// Source links for one entry. direct = goes straight to a page; search = a web search limited to that site.
const ddg = (site, q) => `https://duckduckgo.com/?q=${encodeURIComponent("site:" + site + " " + q)}`;
export function linksFor(s) {
  const out = [];
  const sci = (s.sci || "").trim(), binomial = /^[A-Z][a-z]+ [a-z]+$/.test(sci);
  if (s.sf) out.push({ label: "Seriously Fish page", url: `https://www.seriouslyfish.com/species/${s.sf}/`, type: "direct" });
  if (binomial && s.kind !== "plant") out.push({ label: "FishBase summary", url: `https://www.fishbase.se/summary/${sci.replace(" ", "-")}.html`, type: "direct" });
  if (binomial && s.kind === "plant") out.push({ label: "Wikipedia", url: `https://en.wikipedia.org/wiki/${sci.replace(" ", "_")}`, type: "direct" });
  out.push({ label: "Search Aquarium Co-op", url: ddg("aquariumcoop.com", s.name), type: "search" });
  if (!s.sf && s.kind !== "plant") out.push({ label: "Search Seriously Fish", url: ddg("seriouslyfish.com", binomial ? sci : s.name), type: "search" });
  if (s.kind === "plant" && !binomial) out.push({ label: "Search Tropica plants", url: ddg("tropica.com", s.name), type: "search" });
  for (const l of s.links || []) if (l && l.url) out.push({ label: l.label || l.url, url: l.url, type: "yours" });
  return out;
}
