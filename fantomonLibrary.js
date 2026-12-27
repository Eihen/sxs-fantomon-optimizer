/**
 * Quality multipliers from the game data / ability tree scaling.
 * Flat nodes (HP / ATK / DEF / SPD) and percent nodes scale separately:
 *   Epic:      flat 0.83, pct 1.0
 *   Legendary: flat 0.92, pct 1.1
 *   Mythic:    flat 1.00, pct 1.2
 */
export const QUALITY_FLAT_MULT = {
  epic: 0.83,
  legendary: 0.92,
  mythic: 1.0,
};

export const QUALITY_PCT_MULT = {
  epic: 1.0,
  legendary: 1.1,
  mythic: 1.2,
};

export const QUALITY_COLORS = {
  epic: "#c084fc",
  legendary: "#fb923c",
  mythic: "#facc15",
};

export const SLOT_SHARES = {
  main: 1.0,
  side: 0.5,
  idle: 0.2,
};

/** Raw synchro values above this threshold are treated as percentages. */
export const SYNCHRO_PERCENT_THRESHOLD = 1.5;

/** Material tier conversion to role base units. */
export const MATERIAL_UNITS = {
  blue: 1,
  purple: 4,
  orange: 16,
};

export function materialsToBudget(materials) {
  return (
    MATERIAL_UNITS.blue * (Number(materials?.blue) || 0) +
    MATERIAL_UNITS.purple * (Number(materials?.purple) || 0) +
    MATERIAL_UNITS.orange * (Number(materials?.orange) || 0)
  );
}

/** Default UI material counts per role. */
export const DEFAULT_MATERIALS = {
  dps:  { blue: 4710, purple: 2290, orange: 0 },
  tank: { blue: 4580, purple: 1240, orange: 0 },
  sup:  { blue: 5140, purple: 1010, orange: 0 },
};

export const DEFAULT_BUDGETS = Object.fromEntries(
  Object.entries(DEFAULT_MATERIALS).map(([role, materials]) => [
    role,
    materialsToBudget(materials),
  ])
);

/** Global optimizer and UI limits. */
export const MAX_APTITUDE_PAGES = 30;
export const DP_BUCKET_STEP = 10;
export const MAX_BREAKPOINT_STEPS = 3;
export const TOP_SLOT_CANDIDATES = 5;
export const SCORE_EPSILON = 1e-9;
export const STORAGE_KEY = "sxs_fantomon_calc_v5";

/**
 * Manually verified level-181 Fantomon base stats, observed in-game at
 * 50% inheritance (0 synchro, 50% slot). These observed values are the
 * final source of truth.
 */
export const PET_BASE_STATS_LV181_50PCT_VERIFIED = {
  epic:      { hp: 52800,  atk: 10500, def: 10500, spd: 8460  },
  legendary: { hp: 79300,  atk: 15800, def: 15800, spd: 12600 },
  mythic:    { hp: 105000, atk: 21100, def: 21100, spd: 16900 },
};

/**
 * Full (100%) Base_0,pet baseline used in the stat formula. The verified
 * 50% values are doubled because the 50% slot already applies a ×0.5
 * inheritance multiplier.
 *
 * A generic formula with stable values for all levels could not be verified,
 * so these player-verified figures are used as the current baseline.
 */
export const PET_BASE_LEVEL = 181;

export const PET_BASE_STATS_BY_QUALITY = Object.fromEntries(
  Object.entries(PET_BASE_STATS_LV181_50PCT_VERIFIED).map(([quality, stats]) => [
    quality,
    {
      hp: stats.hp * 2,
      atk: stats.atk * 2,
      def: stats.def * 2,
      spd: stats.spd * 2,
    },
  ])
);

/**
 * Full Fantomon catalog (19 pets across DPS, Tank, Support).
 * `synchroBonusPct` is the bonus ABOVE the 20% base slot (e.g. 46.2 for 66.2% - 20%).
 */
export const FANTOMON_CATALOG = [
  // DPS
  { id: "falko",      name: "Falko",           color: "purple", quality: "epic",      role: "dps",  synchroBonusPct: 40.0 },
  { id: "mumpkin",    name: "Mumpkin",         color: "orange", quality: "legendary", role: "dps",  synchroBonusPct: 0.0  },
  { id: "kels",       name: "Kels",            color: "orange", quality: "legendary", role: "dps",  synchroBonusPct: 8.4  },
  { id: "zeioletus",  name: "Zeioletus",       color: "orange", quality: "legendary", role: "dps",  synchroBonusPct: 46.2 },
  { id: "hexitty",    name: "Hexitty",         color: "orange", quality: "legendary", role: "dps",  synchroBonusPct: 0.0  },
  { id: "nyx",        name: "Nyxarchon",       color: "yellow", quality: "mythic",    role: "dps",  synchroBonusPct: 24.0 },

  // Tank
  { id: "boaro",      name: "Boaro",           color: "purple", quality: "epic",      role: "tank", synchroBonusPct: 40.0 },
  { id: "terragon",   name: "Terragon",        color: "orange", quality: "legendary", role: "tank", synchroBonusPct: 46.2 },
  { id: "armopi",     name: "Armopi",          color: "orange", quality: "legendary", role: "tank", synchroBonusPct: 49.0 },
  { id: "cabbage",    name: "Cabbage Dog",     color: "orange", quality: "legendary", role: "tank", synchroBonusPct: 0.0  },
  { id: "luminarch",  name: "Luminarch Steed", color: "orange", quality: "legendary", role: "tank", synchroBonusPct: 0.0  },
  { id: "aegiswing",  name: "Aegiswing",       color: "yellow", quality: "mythic",    role: "tank", synchroBonusPct: 0.0  },

  // Support
  { id: "mandragora", name: "Mandragora",      color: "purple", quality: "epic",      role: "sup",  synchroBonusPct: 40.0 },
  { id: "chomusuke",  name: "Chomusuke",       color: "purple", quality: "epic",      role: "sup",  synchroBonusPct: 3.0  },
  { id: "sylvaerie",  name: "Sylvaerie",       color: "orange", quality: "legendary", role: "sup",  synchroBonusPct: 46.2 },
  { id: "herbote",    name: "Herbote",         color: "orange", quality: "legendary", role: "sup",  synchroBonusPct: 42.0 },
  { id: "pandarial",  name: "Pandarial",       color: "yellow", quality: "mythic",    role: "sup",  synchroBonusPct: 24.0 },
  { id: "prismora",   name: "Prismora",        color: "yellow", quality: "mythic",    role: "sup",  synchroBonusPct: 0.0  },
  { id: "yoldra",     name: "Yoldra",          color: "yellow", quality: "mythic",    role: "sup",  synchroBonusPct: 0.0  },
];

export const STAT_KEYS = [
  "atk",
  "dmgBoost",
  "dmgReduction",
  "spd",
  "def",
  "hp",
  "critRate",
  "accuracy",
  "blockRate",
];

export const FLAT_STAT_KEYS = ["atk", "def", "spd", "hp"];

export const PCT_STAT_KEYS = [
  "dmgBoost",
  "dmgReduction",
  "critRate",
  "accuracy",
  "blockRate",
];

/** Maps each flat stat to its matching percentage node field on the tree. */
export const FLAT_PCT_KEYS = {
  atk: "atkPct",
  def: "defPct",
  spd: "spdPct",
  hp: "hpPct",
};

export const STAT_LABELS = {
  atk: "ATK",
  dmgBoost: "DMG Boost",
  dmgReduction: "DMG Reduction",
  spd: "SPD",
  def: "DEF",
  hp: "HP",
  critRate: "Crit Rate",
  accuracy: "Accuracy",
  blockRate: "Block Rate",
};

export const WEIGHT_PRESETS = {
  dps: {
    label: "DPS Preset",
    priority: ["dmgBoost", "critRate", "accuracy", "atk", "spd", "dmgReduction", "def", "hp", "blockRate"],
  },
  tank: {
    label: "Tank Preset",
    priority: ["blockRate", "dmgReduction", "def", "hp", "spd", "dmgBoost", "atk", "critRate", "accuracy"],
  },
};

/**
 * Weight formula coefficients per stat:
 *   weight = scale * (base + rankScale * rankFactor)
 * where rankFactor = (STAT_KEYS.length - priorityIndex) / STAT_KEYS.length.
 */
export const WEIGHT_COEFFICIENTS = {
  atk:          { scale: 1.0,  base: 0.4, rankScale: 1.6 },
  dmgBoost:     { scale: 50.0, base: 0.3, rankScale: 1.4 },
  dmgReduction: { scale: 15.0, base: 0.3, rankScale: 1.4 },
  spd:          { scale: 1.2,  base: 0.2, rankScale: 1.2 },
  def:          { scale: 0.8,  base: 0.2, rankScale: 1.2 },
  hp:           { scale: 0.15, base: 0.2, rankScale: 1.0 },
  critRate:     { scale: 25.0, base: 0.2, rankScale: 1.0 },
  accuracy:     { scale: 20.0, base: 0.2, rankScale: 1.0 },
  blockRate:    { scale: 20.0, base: 0.2, rankScale: 1.0 },
};

export function priorityToWeights(priorityOrder) {
  const weights = {};
  const n = priorityOrder.length;
  priorityOrder.forEach((stat, idx) => {
    const coeff = WEIGHT_COEFFICIENTS[stat];
    if (!coeff) return;
    const rankFactor = (n - idx) / n;
    weights[stat] = coeff.scale * (coeff.base + coeff.rankScale * rankFactor);
  });
  return weights;
}
