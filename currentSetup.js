import { SCORE_EPSILON, SLOT_SHARES } from "./fantomonLibrary.js";
import {
  buildPetPageOptions,
  computeSetupStats,
  getTotalInheritanceShare,
} from "./scoring.js";
import { generateSlotCandidates } from "./dpSolver.js";

/**
 * Evaluates a fixed page allocation (completed pages per pet) using the best
 * Main + 3 Sides slot arrangement for those fixed pages.
 */
export function evaluateFixedSetup({ pets, trees, weights, allocations }) {
  if (!Array.isArray(pets) || pets.length < 4) return null;

  const chosenByPet = new Map();
  const fixedAllocations = {};

  for (const pet of pets) {
    const rolePages = trees[pet.role] ?? [];
    const options = buildPetPageOptions(
      pet,
      rolePages,
      weights,
      Number.MAX_SAFE_INTEGER
    );
    const requested = Math.max(0, Math.trunc(Number(allocations?.[pet.id]) || 0));
    const chosen =
      options.find((option) => option.pages === requested) ??
      options[options.length - 1] ??
      options[0];
    chosenByPet.set(pet.id, chosen);
    fixedAllocations[pet.id] = chosen.pages;
  }

  const candidates = generateSlotCandidates(pets);
  let best = null;

  for (const candidate of candidates) {
    let totalScore = 0;
    for (const pet of pets) {
      const share = getTotalInheritanceShare(
        candidate.slotMap.get(pet.id) ?? SLOT_SHARES.idle,
        pet
      );
      totalScore += share * chosenByPet.get(pet.id).value;
    }
    if (!best || totalScore > best.totalScore + SCORE_EPSILON) {
      best = { ...candidate, totalScore };
    }
  }

  if (!best) return null;

  const stats = computeSetupStats(pets, best.slotMap, fixedAllocations, trees);
  const spent = { dps: 0, tank: 0, sup: 0 };
  for (const pet of pets) {
    spent[pet.role] = (spent[pet.role] ?? 0) + (chosenByPet.get(pet.id).cost ?? 0);
  }

  return {
    totalScore: best.totalScore,
    mainSlot: best.main.name,
    sideSlots: best.sides.map((side) => side.name),
    slotMap: best.slotMap,
    allocations: fixedAllocations,
    stats,
    spent,
  };
}

/**
 * Page-count changes required to go from one allocation to another.
 */
export function buildPageChangeMoves(pets, currentAllocations, targetAllocations) {
  const moves = [];
  for (const pet of pets) {
    const fromPage = Math.max(0, Math.trunc(Number(currentAllocations?.[pet.id]) || 0));
    const toPage = Math.max(0, Math.trunc(Number(targetAllocations?.[pet.id]) || 0));
    if (fromPage === toPage) continue;
    moves.push({
      petId: pet.id,
      petName: pet.name,
      quality: pet.quality,
      fromPage,
      toPage,
      deltaPages: toPage - fromPage,
      direction: toPage > fromPage ? "up" : "down",
    });
  }
  return moves.sort(
    (a, b) =>
      Math.abs(b.deltaPages) - Math.abs(a.deltaPages) ||
      a.petName.localeCompare(b.petName)
  );
}
