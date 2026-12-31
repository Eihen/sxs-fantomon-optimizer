import { materialsToBudget } from "./fantomonLibrary.js";

/**
 * Per-pet aptitude progression model.
 *
 * A pet's progress is:
 *   {
 *     completedPages: number,   // fully completed pages, 0..rolePages.length
 *     fullNodes: number,        // fully maxed nodes (Lv 10) on the next page
 *     partialNodes: number[],   // levels (1..9) of partially filled nodes on the next page
 *   }
 *
 * A node at level L has paid for incremental levels 1..L of the page
 * template's `nodeLevelCosts`. A full node pays all 10 levels.
 */

export const ROLES = ["dps", "tank", "sup"];
const TIERS = ["blue", "purple", "orange"];

function emptyMaterials() {
  return { blue: 0, purple: 0, orange: 0 };
}

function addMaterials(target, source) {
  target.blue += Number(source?.blue) || 0;
  target.purple += Number(source?.purple) || 0;
  target.orange += Number(source?.orange) || 0;
  return target;
}

function clampInt(value, min, max) {
  const num = Math.trunc(Number(value));
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

export function createEmptyProgress() {
  return { completedPages: 0, fullNodes: 0, partialNodes: [] };
}

export function cloneProgress(progress) {
  return {
    completedPages: progress?.completedPages ?? 0,
    fullNodes: progress?.fullNodes ?? 0,
    partialNodes: Array.isArray(progress?.partialNodes) ? [...progress.partialNodes] : [],
  };
}

/**
 * Clamps a pet's progress to its role tree and rolls a fully maxed next page
 * into `completedPages`. Partial nodes remain partial (levels 1..9).
 */
export function normalizePetProgress(rolePages, rawProgress) {
  const pages = Array.isArray(rolePages) ? rolePages : [];
  const maxPages = pages.length;
  let completedPages = clampInt(rawProgress?.completedPages, 0, maxPages);

  if (completedPages >= maxPages) {
    return { completedPages: maxPages, fullNodes: 0, partialNodes: [] };
  }

  const page = pages[completedPages];
  const nodeCount = Math.max(0, Math.trunc(Number(page?.nodeCount) || 0));

  let fullNodes = Math.max(0, Math.trunc(Number(rawProgress?.fullNodes) || 0));
  let extraFull = 0;
  const partialNodes = [];

  if (Array.isArray(rawProgress?.partialNodes)) {
    for (const rawLevel of rawProgress.partialNodes) {
      const level = Math.trunc(Number(rawLevel));
      if (!Number.isFinite(level)) continue;
      if (level >= 10) extraFull += 1;
      else if (level >= 1) partialNodes.push(level);
    }
  }

  fullNodes += extraFull;
  partialNodes.sort((a, b) => a - b);
  if (partialNodes.length > nodeCount) partialNodes.length = nodeCount;

  const maxFull = Math.max(0, nodeCount - partialNodes.length);
  fullNodes = Math.min(fullNodes, maxFull);

  if (nodeCount > 0 && fullNodes === nodeCount && partialNodes.length === 0) {
    completedPages += 1;
    if (completedPages >= maxPages) {
      return { completedPages: maxPages, fullNodes: 0, partialNodes: [] };
    }
    return { completedPages, fullNodes: 0, partialNodes: [] };
  }

  return { completedPages, fullNodes, partialNodes };
}

export function normalizeProgressMap(catalog, trees, rawProgressByPet = {}) {
  const out = {};
  for (const pet of catalog) {
    out[pet.id] = normalizePetProgress(
      trees[pet.role] ?? [],
      rawProgressByPet?.[pet.id]
    );
  }
  return out;
}

/** Cumulative materials to raise one node from level 0 to `level` (1..10). */
export function getNodeCumulativeMaterials(pageData, level) {
  const out = emptyMaterials();
  const levels = pageData?.nodeLevelCosts ?? [];
  const capped = Math.min(Math.max(0, Math.trunc(Number(level) || 0)), levels.length);
  for (let i = 0; i < capped; i++) addMaterials(out, levels[i]);
  return out;
}

export function getNodeFullMaterials(pageData) {
  return getNodeCumulativeMaterials(pageData, 10);
}

/** Materials invested in the in-progress page of one pet. */
export function getInProgressPageCost(pageData, fullNodes, partialNodes) {
  const materials = emptyMaterials();
  if (!pageData) return { materials, cost: 0 };

  const full = getNodeFullMaterials(pageData);
  const fullCount = Math.max(0, Math.trunc(Number(fullNodes) || 0));
  for (let i = 0; i < fullCount; i++) addMaterials(materials, full);

  if (Array.isArray(partialNodes)) {
    for (const rawLevel of partialNodes) {
      const level = clampInt(rawLevel, 1, 10);
      addMaterials(materials, getNodeCumulativeMaterials(pageData, level));
    }
  }

  return { materials, cost: materialsToBudget(materials) };
}

/**
 * Computes normalized progress and invested materials for one pet.
 */
export function computePetProgressCost(rolePages, rawProgress) {
  const pages = Array.isArray(rolePages) ? rolePages : [];
  const progress = normalizePetProgress(pages, rawProgress);
  const materials = emptyMaterials();
  let currentPageCost = { materials: emptyMaterials(), cost: 0 };

  for (let i = 0; i < progress.completedPages; i++) {
    addMaterials(materials, pages[i]?.materials);
  }

  if (progress.completedPages < pages.length) {
    const page = pages[progress.completedPages];
    currentPageCost = getInProgressPageCost(
      page,
      progress.fullNodes,
      progress.partialNodes
    );
    addMaterials(materials, currentPageCost.materials);
  }

  return {
    progress,
    materials,
    cost: materialsToBudget(materials),
    currentPageCost,
  };
}

/**
 * Aggregates invested materials per role across every catalog pet.
 * Progress counts even for pets whose roster checkbox is off, because those
 * materials are still part of the role's total pool.
 */
export function computeProgressByRole(catalog, trees, progressByPet = {}) {
  const out = Object.fromEntries(
    ROLES.map((role) => [
      role,
      { role, materials: emptyMaterials(), cost: 0, byPet: {} },
    ])
  );

  for (const pet of catalog) {
    const role = pet.role;
    const bucket = out[role];
    if (!bucket) continue;
    const info = computePetProgressCost(trees[role] ?? [], progressByPet?.[pet.id]);
    bucket.byPet[pet.id] = info;
    addMaterials(bucket.materials, info.materials);
    bucket.cost += info.cost;
  }

  return out;
}

export function getProgressTierTotals(materials) {
  return TIERS.reduce((sum, tier) => sum + (Number(materials?.[tier]) || 0), 0);
}
