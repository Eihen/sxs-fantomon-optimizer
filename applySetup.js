import { MATERIAL_UNITS, materialsToBudget } from "./fantomonLibrary.js";
import {
  computeProgressByRole,
  normalizeProgressMap,
} from "./progression.js";

const ROLES = ["dps", "tank", "sup"];
const TIERS = ["blue", "purple", "orange"];

function emptyMaterials() {
  return { blue: 0, purple: 0, orange: 0 };
}

function normalizeCount(value) {
  const num = Math.trunc(Number(value));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num;
}

function normalizeBag(bag) {
  return {
    blue: normalizeCount(bag?.blue),
    purple: normalizeCount(bag?.purple),
    orange: normalizeCount(bag?.orange),
  };
}

/**
 * Recomputes leftover bag counts after progress materials change.
 *
 * The role pool is treated in base units (blue = 1, purple = 4, orange = 16)
 * while still preserving tier counts wherever possible. If a tier's
 * component difference goes negative, the value is covered from surplus
 * tiers with exact change, so the leftover base-unit total is preserved.
 */
export function computeLeftoverBagMaterials({
  bag,
  oldProgressMaterials,
  newProgressMaterials,
}) {
  const normalizedBag = normalizeBag(bag);
  const oldMat = normalizeBag(oldProgressMaterials);
  const newMat = normalizeBag(newProgressMaterials);
  const remainder = {};

  for (const tier of TIERS) {
    remainder[tier] = normalizedBag[tier] + oldMat[tier] - newMat[tier];
  }

  const leftoverValue = materialsToBudget(remainder);
  if (leftoverValue <= 0) {
    return {
      materials: emptyMaterials(),
      leftover: Math.max(0, leftoverValue),
      shortfall: Math.max(0, -leftoverValue),
    };
  }

  const final = {};
  let deficitValue = 0;
  for (const tier of TIERS) {
    final[tier] = Math.max(0, remainder[tier]);
    if (remainder[tier] < 0) {
      deficitValue += -remainder[tier] * MATERIAL_UNITS[tier];
    }
  }

  // Cover negative tier remainders by withdrawing value from positive tiers,
  // breaking larger tiers into smaller change when needed. Prefer spending
  // smaller denominations first so higher tiers are preserved when possible.
  while (deficitValue > 0) {
    const tier = TIERS.find((t) => final[t] > 0);
    if (!tier) break;
    const unit = MATERIAL_UNITS[tier];
    if (unit <= deficitValue) {
      final[tier] -= 1;
      deficitValue -= unit;
      continue;
    }

    final[tier] -= 1;
    let change = unit - deficitValue;
    deficitValue = 0;
    const tierIndex = TIERS.indexOf(tier);
    for (let i = tierIndex - 1; i >= 0 && change > 0; i--) {
      const lowerTier = TIERS[i];
      const lowerUnit = MATERIAL_UNITS[lowerTier];
      const count = Math.floor(change / lowerUnit);
      if (count > 0) {
        final[lowerTier] += count;
        change -= count * lowerUnit;
      }
    }
  }

  return {
    materials: final,
    leftover: materialsToBudget(final),
    shortfall: 0,
  };
}

/**
 * Applies a page allocation (petId -> completed pages) to the configured
 * progression and leftover bag materials.
 *
 * Changing a pet's completed pages clears its in-progress next-page nodes.
 * If the completed-page count is unchanged, that pet's partial node progress
 * is preserved. Role budgets are kept constant by moving the material delta
 * between progress and the leftover bag. When the target costs more than the
 * current total budget (a future tip with a shortfall), the bag is clamped to
 * zero and the extra amount is reported as `addedShortfall`.
 */
export function applyAllocationToSetup({
  catalog,
  trees,
  progressByPet,
  bagByRole,
  allocations,
}) {
  const petById = new Map(catalog.map((pet) => [pet.id, pet]));
  const oldNormalized = normalizeProgressMap(catalog, trees, progressByPet);
  const nextProgress = Object.fromEntries(
    catalog.map((pet) => [
      pet.id,
      {
        completedPages: oldNormalized[pet.id].completedPages,
        fullNodes: oldNormalized[pet.id].fullNodes,
        partialNodes: [...oldNormalized[pet.id].partialNodes],
      },
    ])
  );
  const oldProgressByRole = computeProgressByRole(catalog, trees, oldNormalized);
  const changedRoles = new Set();
  let changedPetCount = 0;

  for (const [petId, rawTarget] of Object.entries(allocations ?? {})) {
    const pet = petById.get(petId);
    if (!pet) continue;
    const rolePages = trees[pet.role] ?? [];
    const targetPages = Math.min(
      rolePages.length,
      Math.max(0, Math.trunc(Number(rawTarget) || 0))
    );
    const current = oldNormalized[petId];
    if (!current || targetPages === current.completedPages) continue;

    nextProgress[petId] = {
      completedPages: targetPages,
      fullNodes: 0,
      partialNodes: [],
    };
    changedRoles.add(pet.role);
    changedPetCount += 1;
  }

  const normalizedNext = normalizeProgressMap(catalog, trees, nextProgress);
  const newProgressByRole = computeProgressByRole(catalog, trees, normalizedNext);
  const nextMaterials = {};
  const roleChanges = {};

  for (const role of ROLES) {
    const oldBag = normalizeBag(bagByRole?.[role]);
    if (!changedRoles.has(role)) {
      nextMaterials[role] = oldBag;
      continue;
    }

    const oldProgress = oldProgressByRole[role] ?? {
      materials: emptyMaterials(),
      cost: 0,
    };
    const newProgress = newProgressByRole[role] ?? {
      materials: emptyMaterials(),
      cost: 0,
    };
    const oldBudget = materialsToBudget(oldBag) + oldProgress.cost;
    const result = computeLeftoverBagMaterials({
      bag: oldBag,
      oldProgressMaterials: oldProgress.materials,
      newProgressMaterials: newProgress.materials,
    });

    nextMaterials[role] = result.materials;
    roleChanges[role] = {
      changed: true,
      oldProgressCost: oldProgress.cost,
      newProgressCost: newProgress.cost,
      oldBudget,
      newBudget: newProgress.cost + materialsToBudget(result.materials),
      oldBag,
      newBag: result.materials,
      addedShortfall: result.shortfall,
    };
  }

  return {
    progress: normalizedNext,
    materials: nextMaterials,
    roles: roleChanges,
    changedPetCount,
    changed: changedPetCount > 0,
  };
}
