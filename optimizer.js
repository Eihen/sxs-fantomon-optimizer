import {
  DP_BUCKET_STEP,
  FANTOMON_CATALOG,
  MAX_APTITUDE_PAGES,
  SLOT_SHARES,
  TOP_SLOT_CANDIDATES,
} from "./fantomonLibrary.js";
import { PET_TREES } from "./petTrees.js";
import { generateSlotCandidates, solveRoleDP } from "./dpSolver.js";
import { computeSetupStats } from "./scoring.js";
import { computeBreakpointRecommendations } from "./breakpoints.js";

const ROLES = ["dps", "tank", "sup"];

export function optimizeFantomonSetup({
  pets = FANTOMON_CATALOG,
  trees = PET_TREES,
  budgets,
  weights,
  dpStep = DP_BUCKET_STEP,
  maxPage = MAX_APTITUDE_PAGES,
  topK = TOP_SLOT_CANDIDATES,
}) {
  const normalizedPets = pets.map((pet) => ({
    ...pet,
    maxPage: pet.maxPage ?? maxPage,
  }));
  const petsByRole = Object.fromEntries(
    ROLES.map((role) => [role, normalizedPets.filter((pet) => pet.role === role)])
  );

  const candidates = generateSlotCandidates(normalizedPets);
  const dpCache = new Map();
  const evaluated = [];

  for (const candidate of candidates) {
    let totalScore = 0;
    const spent = {};
    const allocations = {};

    for (const role of ROLES) {
      const rolePets = petsByRole[role];
      const budget = budgets[role] ?? 0;

      // A role's DP only depends on its own pets' slot shares, so identical
      // role-local share assignments reuse the cached DP result.
      const shareSignature = rolePets
        .map((pet) => candidate.slotMap.get(pet.id) ?? SLOT_SHARES.idle)
        .join(",");
      const cacheKey = `${role}|${budget}|${dpStep}|${shareSignature}`;

      let result = dpCache.get(cacheKey);
      if (!result) {
        result = solveRoleDP(
          rolePets,
          candidate.slotMap,
          trees,
          weights,
          budget,
          dpStep
        );
        dpCache.set(cacheKey, result);
      }

      totalScore += result.score;
      spent[role] = result.exactCost;
      Object.assign(allocations, result.picks);
    }

    evaluated.push({
      totalScore,
      mainSlot: candidate.main.name,
      sideSlots: candidate.sides.map((side) => side.name),
      slotMap: candidate.slotMap,
      spent,
      allocations,
    });
  }

  evaluated.sort((a, b) => b.totalScore - a.totalScore);
  if (evaluated.length === 0) return null;

  const topCandidates = evaluated.slice(0, topK).map((candidate) => ({
    ...candidate,
    stats: computeSetupStats(
      normalizedPets,
      candidate.slotMap,
      candidate.allocations,
      trees
    ),
  }));
  const bestOverall = topCandidates[0];

  const leftoverAdvice = computeBreakpointRecommendations(
    normalizedPets,
    bestOverall.slotMap,
    bestOverall.allocations,
    trees,
    weights,
    budgets,
    dpStep
  );

  return {
    ...bestOverall,
    leftoverAdvice,
    topCandidates,
  };
}
