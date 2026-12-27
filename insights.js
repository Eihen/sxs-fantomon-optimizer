import {
  DP_BUCKET_STEP,
  MAX_APTITUDE_PAGES,
  SLOT_SHARES,
  STAT_KEYS,
} from "./fantomonLibrary.js";
import { buildPetPageOptions, computeSetupStats, getTotalInheritanceShare } from "./scoring.js";
import { solveRoleDP } from "./dpSolver.js";

const ROLES = ["dps", "tank", "sup"];

function scoreRoleAllocation(petsInRole, slotMap, picks, trees, weights, budget) {
  let score = 0;
  let spent = 0;
  const items = [];

  for (const pet of petsInRole) {
    const pages = picks[pet.id] ?? 0;
    const opts = buildPetPageOptions(pet, trees[pet.role] ?? [], weights, budget);
    const chosen = opts.find((o) => o.pages === pages) ?? opts[0];
    const share = getTotalInheritanceShare(slotMap.get(pet.id) ?? SLOT_SHARES.idle, pet);
    const contrib = share * chosen.value;

    score += contrib;
    spent += chosen.cost;
    items.push({ id: pet.id, name: pet.name, pages, cost: chosen.cost, share, contrib });
  }

  return { score, spent, items };
}

function statDiffs(stats, baselineStats) {
  const diffs = {};
  for (const key of STAT_KEYS) {
    diffs[key] = (stats?.[key] ?? 0) - (baselineStats?.[key] ?? 0);
  }
  return diffs;
}

function allocationChips(items) {
  return items.filter((x) => x.pages > 0).map((x) => `${x.name} P${x.pages}`);
}

/**
 * Full-budget greedy spread: distributes pages across every pet in the role
 * repeatedly until no additional complete page fits in the remaining budget.
 */
function buildFullBudgetSpreadPicks(pets, trees, budgets) {
  const picks = {};
  for (const role of ROLES) {
    const rolePets = pets.filter((p) => p.role === role);
    const rolePages = trees[role] ?? [];
    let rem = budgets[role] ?? 0;
    for (const pet of rolePets) picks[pet.id] = 0;

    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const pet of rolePets) {
        const nextIdx = picks[pet.id];
        const nextPage = rolePages[nextIdx];
        if (nextPage && nextPage.cost <= rem) {
          picks[pet.id] = nextIdx + 1;
          rem -= nextPage.cost;
          progressed = true;
        }
      }
    }
  }
  return picks;
}

function solveCappedRole(rolePets, slotMap, trees, weights, budget, dpStep, capId, capPages) {
  const cappedPets = rolePets.map((p) =>
    p.id === capId ? { ...p, maxPage: Math.min(p.maxPage ?? MAX_APTITUDE_PAGES, capPages) } : p
  );
  return solveRoleDP(cappedPets, slotMap, trees, weights, budget, dpStep);
}

/**
 * Generates side-by-side comparison data against the #1 configuration.
 *
 * Each card carries the alternative's raw score and inherited stats, plus
 * `statDiffs` / `scoreDiff` relative to #1 (alternative minus #1).
 */
export function generateDeterministicInsights({
  best,
  pets,
  trees,
  budgets,
  weights,
  dpStep = DP_BUCKET_STEP,
}) {
  const cards = [];
  const spreadPicks = buildFullBudgetSpreadPicks(pets, trees, budgets);
  const teamBaselineStats = computeSetupStats(
    pets, best.slotMap, best.allocations, trees
  ).total;

  for (const role of ROLES) {
    const rolePets = pets.filter((p) => p.role === role);
    const budget = budgets[role] ?? 0;
    if (rolePets.length === 0 || budget <= 0) continue;

    const bestRole = scoreRoleAllocation(
      rolePets, best.slotMap, best.allocations, trees, weights, budget
    );
    const bestRoleStats = computeSetupStats(
      rolePets, best.slotMap, best.allocations, trees
    ).total;
    const baseline = {
      label: "Optimal DP (#1)",
      score: bestRole.score,
      spent: bestRole.spent,
      chips: allocationChips(bestRole.items),
      stats: bestRoleStats,
    };

    const spreadRole = scoreRoleAllocation(
      rolePets, best.slotMap, spreadPicks, trees, weights, budget
    );
    const spreadStats = computeSetupStats(
      rolePets, best.slotMap, spreadPicks, trees
    ).total;

    cards.push({
      id: `spread-${role}`,
      role: role.toUpperCase(),
      title: `${role.toUpperCase()}: Optimal vs. Full-Budget Spread`,
      description: "Every pet in the role receives pages round-robin until the role budget runs out.",
      scoreDelta: Number((bestRole.score - spreadRole.score).toFixed(2)),
      scoreDiff: Number((spreadRole.score - bestRole.score).toFixed(2)),
      baseline,
      alternative: {
        label: "Full-Budget Greedy Spread",
        score: spreadRole.score,
        spent: spreadRole.spent,
        chips: allocationChips(spreadRole.items),
        stats: spreadStats,
      },
      statDiffs: statDiffs(spreadStats, bestRoleStats),
    });

    const leader = [...bestRole.items].sort((a, b) => b.pages - a.pages)[0];
    if (leader && leader.pages >= 2) {
      const cappedRes = solveCappedRole(
        rolePets, best.slotMap, trees, weights, budget, dpStep,
        leader.id, leader.pages - 1
      );
      const cappedRole = scoreRoleAllocation(
        rolePets, best.slotMap, cappedRes.picks, trees, weights, budget
      );
      const cappedStats = computeSetupStats(
        rolePets, best.slotMap, cappedRes.picks, trees
      ).total;

      cards.push({
        id: `cap-${role}`,
        role: role.toUpperCase(),
        title: `${role.toUpperCase()}: ${leader.name} P${leader.pages} vs. Cap P${leader.pages - 1}`,
        description: `#1 pushes ${leader.name} to P${leader.pages}; this re-solves the role DP with ${leader.name} capped at P${leader.pages - 1}.`,
        scoreDelta: Number((bestRole.score - cappedRole.score).toFixed(2)),
        scoreDiff: Number((cappedRole.score - bestRole.score).toFixed(2)),
        baseline,
        alternative: {
          label: `Cap ${leader.name} at P${leader.pages - 1}`,
          score: cappedRole.score,
          spent: cappedRole.spent,
          chips: allocationChips(cappedRole.items),
          stats: cappedStats,
        },
        statDiffs: statDiffs(cappedStats, bestRoleStats),
      });
    }
  }

  const naiveSorted = [...pets].sort((a, b) => b.synchroBonusPct - a.synchroBonusPct);
  const naiveMap = new Map();
  naiveSorted.forEach((p, idx) => {
    naiveMap.set(p.id, idx === 0 ? SLOT_SHARES.main : idx <= 3 ? SLOT_SHARES.side : SLOT_SHARES.idle);
  });

  let naiveScore = 0;
  let naiveSpent = 0;
  const naivePicks = {};
  for (const role of ROLES) {
    const rolePets = pets.filter((p) => p.role === role);
    const res = solveRoleDP(
      rolePets, naiveMap, trees, weights, budgets[role] ?? 0, dpStep
    );
    naiveScore += res.score;
    naiveSpent += res.exactCost;
    Object.assign(naivePicks, res.picks);
  }
  const naiveStats = computeSetupStats(
    pets, naiveMap, naivePicks, trees
  ).total;
  const bestTotalSpent = ROLES.reduce((sum, role) => sum + (best.spent?.[role] ?? 0), 0);

  cards.push({
    id: "slots-coupling",
    role: "TEAM",
    title: "TEAM: Joint Slots vs. Naive Synchro Ordering",
    description: "Slots assigned purely by highest synchro bonus across all roles, then DP-solved per role.",
    scoreDelta: Number((best.totalScore - naiveScore).toFixed(2)),
    scoreDiff: Number((naiveScore - best.totalScore).toFixed(2)),
    baseline: {
      label: `${best.mainSlot} Main`,
      score: best.totalScore,
      spent: bestTotalSpent,
      chips: [best.mainSlot, ...best.sideSlots],
      stats: teamBaselineStats,
    },
    alternative: {
      label: `Naive Synchro Ordering (${naiveSorted[0]?.name ?? "Top"} Main)`,
      score: naiveScore,
      spent: naiveSpent,
      chips: naiveSorted.slice(0, 4).map((p, i) => (i === 0 ? `${p.name} Main` : p.name)),
      stats: naiveStats,
    },
    statDiffs: statDiffs(naiveStats, teamBaselineStats),
  });

  return cards;
}
