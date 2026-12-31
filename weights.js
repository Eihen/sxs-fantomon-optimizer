import { STAT_KEYS } from "./fantomonLibrary.js";
import { PET_TREES } from "./petTrees.js";

const ROLES = ["dps", "tank", "sup"];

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

/**
 * Converts a stat priority order into linear scoring weights:
 *
 *   rankFactor = (priorityOrder.length - index) / priorityOrder.length
 *   weight[stat] = rankFactor / STAT_REFERENCES[stat]
 *
 * Dividing by the page reference puts every stat in comparable "page-worth"
 * units, so the priority order (not raw stat magnitude) determines the score.
 */
export function priorityToWeights(
  priorityOrder,
  references = STAT_REFERENCES
) {
  const weights = {};
  const n = priorityOrder.length;

  priorityOrder.forEach((stat, idx) => {
    const reference = Number(references?.[stat]) > 0 ? references[stat] : 1;
    const rankFactor = (n - idx) / n;
    weights[stat] = rankFactor / reference;
  });

  return weights;
}
