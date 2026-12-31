import { STAT_KEYS, WEIGHT_PRESETS } from "./fantomonLibrary.js";
import { PET_TREES } from "./petTrees.js";

const ROLES = ["dps", "tank", "sup"];

export const PRIORITY_TIER_KEYS = ["main", "secondary", "low"];

export const PRIORITY_TIER_LABELS = {
  main: "Main priority",
  secondary: "Secondary",
  low: "Low priority",
};

export const PRIORITY_TIER_MULTIPLIERS = {
  main: 1.0,
  secondary: 0.25,
  low: 0.05,
};

/** Top of a tier gets 1.0×; bottom gets 1 - range = 0.80×. */
export const PRIORITY_ORDER_BOOST_RANGE = 0.2;

/**
 * Page index (1-based) whose same-numbered page across all three role trees
 * defines the "one page worth" reference for each stat. Page 6 is a
 * representative steady-state page: pages 1-2 are smaller/ramped, and pages
 * 6-11 carry roughly the same stat magnitudes.
 */
export const STAT_REFERENCE_PAGE = 6;

/**
 * Computes each stat's reference value from the same page number across every
 * role tree, taking the largest value on that page. This keeps the reference
 * unit consistent across stats (same page index / same material cost) instead
 * of comparing e.g. DPS page 1 with Support page 2.
 */
export function computeStatReferences(trees = PET_TREES, page = STAT_REFERENCE_PAGE) {
  const references = {};
  const pageIndex = Math.max(0, Math.trunc(page) - 1);

  for (const stat of STAT_KEYS) {
    let reference = 0;
    for (const role of ROLES) {
      const value = trees[role]?.[pageIndex]?.[stat] ?? 0;
      if (value > reference) reference = value;
    }
    references[stat] = reference > 0 ? reference : 1;
  }

  return references;
}

export const STAT_REFERENCES = computeStatReferences();

export function clonePriorityTiers(tiers) {
  return Object.fromEntries(
    PRIORITY_TIER_KEYS.map((tier) => [
      tier,
      Array.isArray(tiers?.[tier]) ? [...tiers[tier]] : [],
    ])
  );
}

export function isValidPriorityTiers(tiers) {
  if (!tiers || typeof tiers !== "object") return false;
  const seen = new Set();
  for (const tier of PRIORITY_TIER_KEYS) {
    if (!Array.isArray(tiers[tier])) return false;
    for (const stat of tiers[tier]) {
      if (!STAT_KEYS.includes(stat) || seen.has(stat)) return false;
      seen.add(stat);
    }
  }
  return seen.size === STAT_KEYS.length;
}

export function normalizePriorityTiers(
  tiers,
  fallback = WEIGHT_PRESETS.dps.tiers
) {
  return clonePriorityTiers(isValidPriorityTiers(tiers) ? tiers : fallback);
}

export function flattenPriorityTiers(tiers) {
  return PRIORITY_TIER_KEYS.flatMap((tier) =>
    Array.isArray(tiers?.[tier]) ? tiers[tier] : []
  );
}

export function priorityTiersEqual(a, b) {
  return PRIORITY_TIER_KEYS.every((tier) => {
    const left = a?.[tier];
    const right = b?.[tier];
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, idx) => value === right[idx])
    );
  });
}

/**
 * Converts an old flat priority permutation into tiers using the default
 * 4 / 1 / 4 split, preserving the old order inside those groups.
 */
export function legacyPriorityToTiers(priorityOrder) {
  const fallbackOrder = flattenPriorityTiers(WEIGHT_PRESETS.dps.tiers);
  const seen = new Set();
  const valid =
    Array.isArray(priorityOrder) &&
    priorityOrder.length === STAT_KEYS.length &&
    priorityOrder.every((stat) => {
      if (!STAT_KEYS.includes(stat) || seen.has(stat)) return false;
      seen.add(stat);
      return true;
    });
  const order = valid ? [...priorityOrder] : fallbackOrder;
  return {
    main: order.slice(0, 4),
    secondary: order.slice(4, 5),
    low: order.slice(5),
  };
}

export function getPriorityOrderBoost(position, count) {
  if (!Number.isFinite(count) || count <= 1) return 1;
  const clampedPosition = Math.max(0, Math.min(position, count - 1));
  return 1 - PRIORITY_ORDER_BOOST_RANGE * (clampedPosition / (count - 1));
}

export function getPriorityTierEffectiveMultiplier(tier, position, count) {
  const tierMultiplier = PRIORITY_TIER_MULTIPLIERS[tier] ?? 0;
  return tierMultiplier * getPriorityOrderBoost(position, count);
}

/**
 * Converts tiered stat priorities into linear scoring weights:
 *
 *   weight[stat] = tierMultiplier[tier]
 *                × orderBoost(position, tierSize)
 *                / STAT_REFERENCES[stat]
 *
 * Dividing by the page reference puts every stat in comparable "page-worth"
 * units. Tier multipliers give categories a substantial weight difference,
 * while the position boost makes order inside a tier a smaller adjustment.
 */
export function priorityTiersToWeights(
  tiers,
  references = STAT_REFERENCES
) {
  const weights = {};

  for (const tier of PRIORITY_TIER_KEYS) {
    const stats = Array.isArray(tiers?.[tier]) ? tiers[tier] : [];
    stats.forEach((stat, position) => {
      if (!STAT_KEYS.includes(stat)) return;
      const reference = Number(references?.[stat]) > 0 ? references[stat] : 1;
      const multiplier = getPriorityTierEffectiveMultiplier(
        tier,
        position,
        stats.length
      );
      weights[stat] = multiplier / reference;
    });
  }

  return weights;
}
