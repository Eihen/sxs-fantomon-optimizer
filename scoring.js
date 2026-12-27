import {
  FLAT_PCT_KEYS,
  FLAT_STAT_KEYS,
  PCT_STAT_KEYS,
  PET_BASE_STATS_BY_QUALITY,
  QUALITY_FLAT_MULT,
  QUALITY_PCT_MULT,
  SLOT_SHARES,
  STAT_KEYS,
  SYNCHRO_PERCENT_THRESHOLD,
} from "./fantomonLibrary.js";

export function normalizeSynchroBonus(raw) {
  const numeric = Number(raw) || 0;
  const decimal = numeric > SYNCHRO_PERCENT_THRESHOLD ? numeric / 100 : numeric;
  return Math.max(0, decimal);
}

export function getTotalInheritanceShare(slotShare, pet) {
  const rawBonus = pet.synchroBonusPct ?? pet.synchroBonus ?? 0;
  return slotShare + normalizeSynchroBonus(rawBonus);
}

export function getQualityMults(pet) {
  const quality = pet.quality ?? "mythic";
  return {
    flatMult: QUALITY_FLAT_MULT[quality] ?? QUALITY_FLAT_MULT.mythic,
    pctMult: QUALITY_PCT_MULT[quality] ?? QUALITY_PCT_MULT.mythic,
  };
}

/**
 * Base_0,pet: the pet's own base stats at zero aptitude, using the
 * manually verified level-181 baseline for the pet's quality.
 */
export function getPetBaseStats(pet) {
  const base =
    pet.baseStats ??
    PET_BASE_STATS_BY_QUALITY[pet.quality] ??
    PET_BASE_STATS_BY_QUALITY.mythic;
  return {
    hp: base.hp ?? 0,
    atk: base.atk ?? 0,
    def: base.def ?? 0,
    spd: base.spd ?? 0,
  };
}

/**
 * Sums the first `pages` aptitude pages of a role tree.
 */
export function getCumulativeTreeStats(rolePages, pages) {
  const flat = {};
  const flatPct = {};
  const pct = {};
  for (const k of FLAT_STAT_KEYS) {
    flat[k] = 0;
    flatPct[k] = 0;
  }
  for (const k of PCT_STAT_KEYS) pct[k] = 0;

  const cap = Math.min(pages, rolePages.length);
  for (let i = 0; i < cap; i++) {
    const p = rolePages[i];
    for (const k of FLAT_STAT_KEYS) {
      flat[k] += p[k] ?? 0;
      flatPct[k] += p[FLAT_PCT_KEYS[k]] ?? 0;
    }
    for (const k of PCT_STAT_KEYS) pct[k] += p[k] ?? 0;
  }
  return { flat, flatPct, pct };
}

/**
 * Applies the corrected stat formula to one pet before slot/synchro sharing:
 *   flat stat = (Base_0,pet + flatMult * flat_table) * (1 + pctMult * pct_table)
 *   pct stat  = pctMult * pct_table
 *
 * `flat_table` and `pct_table` are cumulative percentage points (25 = +25%),
 * so the percentage term is divided by 100.
 */
export function computePetStats(pet, rolePages, pages) {
  const { flatMult, pctMult } = getQualityMults(pet);
  const base = getPetBaseStats(pet);
  const { flat, flatPct, pct } = getCumulativeTreeStats(rolePages, pages);
  const out = {};

  for (const k of FLAT_STAT_KEYS) {
    const flatPart = base[k] + flatMult * flat[k];
    const pctMultiplier = 1 + (pctMult * flatPct[k]) / 100;
    out[k] = flatPart * pctMultiplier;
  }
  for (const k of PCT_STAT_KEYS) {
    out[k] = pctMult * pct[k];
  }
  return out;
}

function weightedStatValue(stats, weights) {
  let total = 0;
  for (const k of STAT_KEYS) total += (weights[k] ?? 0) * (stats[k] ?? 0);
  return total;
}

export function buildPetPageOptions(pet, rolePages, weights, budget) {
  const baseScore = pet.baseScore ?? 0;
  const cap = Math.min(pet.maxPage ?? rolePages.length, rolePages.length);

  const options = [];
  const pageCosts = [];
  let cumCost = 0;
  for (let i = 0; i < cap; i++) {
    cumCost += rolePages[i].cost;
    pageCosts.push(cumCost);
  }

  // Page 0 still carries the pet's base stats.
  const zeroStats = computePetStats(pet, rolePages, 0);
  options.push({
    pages: 0,
    cost: 0,
    value: baseScore + weightedStatValue(zeroStats, weights),
    pageCost: 0,
    deltaValue: 0,
  });

  for (let i = 0; i < cap; i++) {
    if (pageCosts[i] > budget) break;
    const pages = rolePages[i].page;
    const stats = computePetStats(pet, rolePages, i + 1);
    const value = baseScore + weightedStatValue(stats, weights);
    const prevValue = options[options.length - 1].value;
    options.push({
      pages,
      cost: pageCosts[i],
      value,
      pageCost: rolePages[i].cost,
      deltaValue: value - prevValue,
    });
  }

  return options;
}

/**
 * Computes total inherited/scaled stats for a setup across roles and overall.
 * Every owned pet contributes its base stats; aptitude pages add on top.
 */
export function computeSetupStats(pets, slotMap, allocations, trees) {
  const roles = ["dps", "tank", "sup"];
  const byRole = { dps: {}, tank: {}, sup: {} };
  const total = {};
  for (const k of STAT_KEYS) {
    total[k] = 0;
    for (const r of roles) byRole[r][k] = 0;
  }

  for (const pet of pets) {
    const pages = allocations[pet.id] ?? 0;
    const rolePages = trees[pet.role] ?? [];
    const share = getTotalInheritanceShare(slotMap.get(pet.id) ?? SLOT_SHARES.idle, pet);
    const stats = computePetStats(pet, rolePages, pages);

    for (const k of STAT_KEYS) {
      const val = stats[k] * share;
      byRole[pet.role][k] += val;
      total[k] += val;
    }
  }

  return { total, byRole };
}

/**
 * Extracts non-dominated (upper-hull) multi-page breakpoints from `currentPage`
 * using amortized ROI: (share * deltaValue) / deltaCost.
 */
export function getPetBreakpoints(pet, currentPage, rolePages, weights, slotShare) {
  const opts = buildPetPageOptions(pet, rolePages, weights, Number.MAX_SAFE_INTEGER);
  const baseOpt = opts.find((o) => o.pages === currentPage) ?? opts[0];
  const share = getTotalInheritanceShare(slotShare, pet);

  const rawJumps = [];
  for (const opt of opts) {
    if (opt.pages <= currentPage) continue;
    const deltaCost = opt.cost - baseOpt.cost;
    if (deltaCost <= 0) continue;
    const gain = share * (opt.value - baseOpt.value);
    rawJumps.push({
      petId: pet.id,
      petName: pet.name,
      quality: pet.quality,
      fromPage: currentPage,
      toPage: opt.pages,
      deltaCost,
      gain,
      roi: gain / deltaCost,
    });
  }

  let bestRoiSoFar = -Infinity;
  const hull = [];
  for (const j of rawJumps) {
    if (j.roi >= bestRoiSoFar * 0.98 || hull.length === 0) {
      hull.push(j);
      if (j.roi > bestRoiSoFar) bestRoiSoFar = j.roi;
    }
  }
  return hull;
}

/*
 * Next-optimized-breakpoint recommendations live in `breakpoints.js`
 * (they re-solve the role DP and therefore depend on `dpSolver.js`).
 */
