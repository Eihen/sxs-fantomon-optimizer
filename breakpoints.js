import {
  DP_BUCKET_STEP,
  MAX_BREAKPOINT_STEPS,
  SCORE_EPSILON,
  SLOT_SHARES,
} from "./fantomonLibrary.js";
import { buildPetPageOptions, getPetBreakpoints, getTotalInheritanceShare } from "./scoring.js";
import { solveRoleDP } from "./dpSolver.js";

const ROLES = ["dps", "tank", "sup"];

function scoreRoleAllocation(rolePets, slotMap, picks, trees, weights) {
  let score = 0;
  let spent = 0;

  for (const pet of rolePets) {
    const opts = buildPetPageOptions(
      pet,
      trees[pet.role] ?? [],
      weights,
      Number.MAX_SAFE_INTEGER
    );
    const chosen = opts.find((o) => o.pages === (picks[pet.id] ?? 0)) ?? opts[0];
    const share = getTotalInheritanceShare(slotMap.get(pet.id) ?? SLOT_SHARES.idle, pet);
    score += share * chosen.value;
    spent += chosen.cost;
  }

  return { score, spent };
}

function buildMoves(rolePets, prevPicks, nextPicks) {
  const moves = [];

  for (const pet of rolePets) {
    const fromPage = prevPicks[pet.id] ?? 0;
    const toPage = nextPicks[pet.id] ?? 0;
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
    (a, b) => b.deltaPages - a.deltaPages || a.petName.localeCompare(b.petName)
  );
}

function findPrimaryIncrease(rolePets, slotMap, prevPicks, nextPicks, trees, weights) {
  let best = null;

  for (const pet of rolePets) {
    const fromPage = prevPicks[pet.id] ?? 0;
    const toPage = nextPicks[pet.id] ?? 0;
    if (toPage <= fromPage) continue;

    const opts = buildPetPageOptions(
      pet,
      trees[pet.role] ?? [],
      weights,
      Number.MAX_SAFE_INTEGER
    );
    const fromOpt = opts.find((o) => o.pages === fromPage) ?? opts[0];
    const toOpt = opts.find((o) => o.pages === toPage) ?? opts[0];
    const share = getTotalInheritanceShare(slotMap.get(pet.id) ?? SLOT_SHARES.idle, pet);
    const contribution = share * (toOpt.value - fromOpt.value);
    const deltaPages = toPage - fromPage;

    if (
      !best ||
      contribution > best.contribution ||
      (contribution === best.contribution && deltaPages > best.deltaPages)
    ) {
      best = {
        petId: pet.id,
        petName: pet.name,
        quality: pet.quality,
        fromPage,
        toPage,
        deltaPages,
        contribution,
      };
    }
  }

  return best
    ? {
        petId: best.petId,
        petName: best.petName,
        quality: best.quality,
        fromPage: best.fromPage,
        toPage: best.toPage,
      }
    : null;
}

/**
 * Finds the sequence of *next optimized steps* for a role.
 *
 * Instead of comparing raw per-pet jump ROI (which is biased toward the
 * highest-share pet and always recommends its next page), this walks the
 * parametric optimum of the role DP:
 *
 *   For the current optimal allocation at budget B, the next breakpoint is
 *   the smallest B* > B such that re-solving the DP at B* produces a strictly
 *   higher role score. `shortfall` = B* - B is the exact extra material needed
 *   on top of the current role budget (i.e. beyond the current leftover), and
 *   the allocation diff between the two optima is the plan to follow.
 *
 * This naturally handles both simple additions (e.g. buy an idle pet's P1)
 * and consolidation moves (e.g. drop several P1 pages to unlock a P5).
 */
function makeStep({
  index,
  extraForThisStep,
  cumulativeExtra,
  shortfall,
  budget,
  spent,
  leftover,
  gain,
  totalGain,
  deltaCost,
  stepDeltaCost,
  moves,
  primary,
  allocations,
}) {
  return {
    index,
    extraForThisStep,
    cumulativeExtra,
    shortfall,
    budget,
    spent,
    leftover,
    gain,
    totalGain,
    deltaCost,
    stepDeltaCost,
    moves,
    primary,
    allocations: { ...allocations },
    // Flat convenience fields for the primary increased pet.
    petId: primary?.petId ?? null,
    petName: primary?.petName ?? null,
    quality: primary?.quality ?? null,
    fromPage: primary?.fromPage ?? 0,
    toPage: primary?.toPage ?? 0,
  };
}

function findNextOptimizedSteps(
  rolePets,
  slotMap,
  trees,
  weights,
  baseBudget,
  basePicks,
  dpStep,
  maxSteps
) {
  const base = scoreRoleAllocation(rolePets, slotMap, basePicks, trees, weights);
  const steps = [];

  let curPicks = { ...basePicks };
  let curScore = base.score;
  let curSpent = base.spent;
  let curBudget = baseBudget;

  const solveAt = (budget) =>
    solveRoleDP(rolePets, slotMap, trees, weights, budget, dpStep);

  // If the starting picks are not already optimal at the current budget
  // (for example, a user's fixed current setup), offer the immediate
  // reallocation as a zero-shortfall step first.
  if (baseBudget > 0) {
    const atBudget = solveAt(baseBudget);
    if (atBudget.score > curScore + SCORE_EPSILON) {
      const moves = buildMoves(rolePets, curPicks, atBudget.picks);
      const primary = findPrimaryIncrease(
        rolePets,
        slotMap,
        curPicks,
        atBudget.picks,
        trees,
        weights
      );
      steps.push(
        makeStep({
          index: 1,
          extraForThisStep: 0,
          cumulativeExtra: 0,
          shortfall: 0,
          budget: baseBudget,
          spent: atBudget.exactCost,
          leftover: baseBudget - atBudget.exactCost,
          gain: atBudget.score - curScore,
          totalGain: atBudget.score - base.score,
          deltaCost: atBudget.exactCost - base.spent,
          stepDeltaCost: atBudget.exactCost - curSpent,
          moves,
          primary,
          allocations: atBudget.picks,
        })
      );
      curPicks = atBudget.picks;
      curScore = atBudget.score;
      curSpent = atBudget.exactCost;
    }
  }

  for (let i = steps.length; i < maxSteps; i++) {
    // Guaranteed improvement bound: add the cheapest next page to the current picks.
    let cheapestNextCost = Infinity;
    for (const pet of rolePets) {
      const opts = buildPetPageOptions(
        pet,
        trees[pet.role] ?? [],
        weights,
        Number.MAX_SAFE_INTEGER
      );
      const curPage = curPicks[pet.id] ?? 0;
      const curOpt = opts.find((o) => o.pages === curPage);
      const nextOpt = opts.find((o) => o.pages === curPage + 1);
      if (!curOpt || !nextOpt) continue;
      cheapestNextCost = Math.min(cheapestNextCost, nextOpt.cost - curOpt.cost);
    }
    if (!Number.isFinite(cheapestNextCost)) break;

    let hi = curSpent + cheapestNextCost;
    if (hi <= curBudget) break;
    if (!(solveAt(hi).score > curScore + SCORE_EPSILON)) break;

    let lo = curBudget;
    while (lo + 1 < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (solveAt(mid).score > curScore + SCORE_EPSILON) hi = mid;
      else lo = mid;
    }

    const res = solveAt(hi);
    if (!(res.score > curScore + SCORE_EPSILON)) break;

    const moves = buildMoves(rolePets, curPicks, res.picks);
    const primary = findPrimaryIncrease(
      rolePets,
      slotMap,
      curPicks,
      res.picks,
      trees,
      weights
    );

    steps.push(
      makeStep({
        index: steps.length + 1,
        extraForThisStep: hi - curBudget,
        cumulativeExtra: hi - baseBudget,
        shortfall: hi - baseBudget,
        budget: hi,
        spent: res.exactCost,
        leftover: hi - res.exactCost,
        gain: res.score - curScore,
        totalGain: res.score - base.score,
        deltaCost: res.exactCost - base.spent,
        stepDeltaCost: res.exactCost - curSpent,
        moves,
        primary,
        allocations: res.picks,
      })
    );

    curPicks = res.picks;
    curScore = res.score;
    curSpent = res.exactCost;
    curBudget = hi;
  }

  return steps;
}

/**
 * Computes the next optimized breakpoint(s) per role after the DP allocation.
 *
 * Each role returns:
 *  - `bestFit`: any hull jump already affordable with current leftover (usually null)
 *  - `bestTarget`: first next optimized step (same object as `steps[0]`)
 *  - `shortfall`: extra base units needed for `bestTarget` beyond current leftover
 *  - `steps`: ordered sequence of next optimized allocation plans as budget grows
 */
export function computeBreakpointRecommendations(
  pets,
  slotMap,
  allocations,
  trees,
  weights,
  budgets,
  dpStep = DP_BUCKET_STEP,
  maxSteps = MAX_BREAKPOINT_STEPS,
  options = {}
) {
  const out = {};

  for (const role of ROLES) {
    const budget = budgets[role] ?? 0;
    const rolePets = pets.filter((p) => p.role === role);
    const pages = trees[role] ?? [];

    let modeledSpent = 0;
    const allBreakpoints = [];

    for (const pet of rolePets) {
      const currentPage = allocations[pet.id] ?? 0;
      const opts = buildPetPageOptions(pet, pages, weights, Number.MAX_SAFE_INTEGER);
      const currentOpt = opts.find((o) => o.pages === currentPage) ?? opts[0];
      modeledSpent += currentOpt.cost;

      const slotShare = slotMap.get(pet.id) ?? SLOT_SHARES.idle;
      const petHull = getPetBreakpoints(pet, currentPage, pages, weights, slotShare);
      allBreakpoints.push(...petHull);
    }

    const spentOverride = options?.spentByRole?.[role];
    const spent = Number.isFinite(spentOverride) ? spentOverride : modeledSpent;
    const leftover = Math.max(0, budget - spent);
    const bestFit =
      allBreakpoints
        .filter((bp) => bp.deltaCost <= leftover)
        .sort((a, b) => b.roi - a.roi)[0] ?? null;

    const steps =
      budget > 0 && rolePets.length > 0
        ? findNextOptimizedSteps(
            rolePets,
            slotMap,
            trees,
            weights,
            budget,
            allocations,
            dpStep,
            maxSteps
          )
        : [];
    const bestTarget = steps[0] ?? null;

    out[role] = {
      budget,
      spent,
      leftover,
      bestFit,
      bestTarget,
      shortfall: bestTarget ? bestTarget.shortfall : 0,
      steps,
    };
  }

  return out;
}

export const computeLeftoverRecommendations = computeBreakpointRecommendations;
