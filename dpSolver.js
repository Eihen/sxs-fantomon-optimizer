import { DP_BUCKET_STEP, SLOT_SHARES } from "./fantomonLibrary.js";
import { buildPetPageOptions, getTotalInheritanceShare } from "./scoring.js";

/**
 * Bucketed knapsack DP per role.
 *
 * Each bucket keeps its Pareto frontier (non-dominated `exactCost` / `score`
 * pairs) instead of a single best state, so a cheaper state can never be
 * pruned in favour of a slightly better state with the same floored bucket
 * that would fail to fit a later page under the exact budget ceiling.
 */
export function solveRoleDP(petsInRole, slotMap, trees, weights, budget, step = DP_BUCKET_STEP) {
  const maxBucket = Math.floor(budget / step);
  let dp = new Map([[0, [{ score: 0, exactCost: 0, picks: {} }]]]);

  function addState(buckets, bucket, state) {
    const list = buckets.get(bucket);
    if (!list) {
      buckets.set(bucket, [state]);
      return;
    }
    for (const existing of list) {
      if (existing.exactCost <= state.exactCost && existing.score >= state.score) return;
    }
    const kept = list.filter(
      (existing) => !(state.exactCost <= existing.exactCost && state.score >= existing.score)
    );
    kept.push(state);
    kept.sort((a, b) => a.exactCost - b.exactCost);
    buckets.set(bucket, kept);
  }

  for (const pet of petsInRole) {
    const slotShare = slotMap.get(pet.id) ?? SLOT_SHARES.idle;
    const totalShare = getTotalInheritanceShare(slotShare, pet);
    const options = buildPetPageOptions(
      pet,
      trees[pet.role] ?? [],
      weights,
      budget
    );

    const next = new Map();

    for (const states of dp.values()) {
      for (const state of states) {
        for (const opt of options) {
          const exactCost = state.exactCost + opt.cost;
          if (exactCost > budget) continue;

          const bucket = Math.min(maxBucket, Math.floor(exactCost / step));
          const score = state.score + totalShare * opt.value;
          addState(next, bucket, {
            score,
            exactCost,
            picks: { ...state.picks, [pet.id]: opt.pages },
          });
        }
      }
    }

    dp = next;
  }

  let best = { score: 0, exactCost: 0, picks: {} };
  for (const states of dp.values()) {
    for (const state of states) {
      if (
        state.score > best.score ||
        (state.score === best.score && state.exactCost < best.exactCost)
      ) {
        best = state;
      }
    }
  }
  return best;
}

export function generateSlotCandidates(pets) {
  const candidates = [];

  for (let mIdx = 0; mIdx < pets.length; mIdx++) {
    const main = pets[mIdx];
    const rest = pets.filter((_, idx) => idx !== mIdx);

    for (let i = 0; i < rest.length; i++) {
      for (let j = i + 1; j < rest.length; j++) {
        for (let k = j + 1; k < rest.length; k++) {
          const sides = [rest[i], rest[j], rest[k]];
          const slotMap = new Map();

          slotMap.set(main.id, SLOT_SHARES.main);
          slotMap.set(sides[0].id, SLOT_SHARES.side);
          slotMap.set(sides[1].id, SLOT_SHARES.side);
          slotMap.set(sides[2].id, SLOT_SHARES.side);

          for (const pet of pets) {
            if (!slotMap.has(pet.id)) slotMap.set(pet.id, SLOT_SHARES.idle);
          }

          candidates.push({ main, sides, slotMap });
        }
      }
    }
  }

  return candidates;
}
