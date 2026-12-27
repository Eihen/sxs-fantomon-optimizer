import { MAX_APTITUDE_PAGES } from "./fantomonLibrary.js";

/**
 * Sword x Staff 30-page Mythic ability trees (no promotion gates).
 * Costs are expressed in role base units (Tier1 + 4 * Tier2 + 16 * Tier3).
 *
 * Flat nodes (`hp/atk/def/spd`) use the flat quality multiplier and are further
 * multiplied by the matching percentage nodes (`hpPct/atkPct/defPct/spdPct`).
 * Percent nodes (`dmgBoost`, `dmgReduction`, `critRate`, `accuracy`, `blockRate`)
 * use the percent quality multiplier. Percentage nodes are stored in percentage
 * points (e.g. 25 = +25%).
 */
export const TREE_REPEAT_START_PAGE = 12;

export const TREE_REPEAT_PAGES = [
  { page: 8,  cost: 6800 },
  { page: 9,  cost: 7344 },
  { page: 10, cost: 7888 },
];

export function build30Pages(basePages) {
  const pages = [...basePages];
  for (let p = TREE_REPEAT_START_PAGE; p <= MAX_APTITUDE_PAGES; p++) {
    const template =
      TREE_REPEAT_PAGES[(p - TREE_REPEAT_START_PAGE) % TREE_REPEAT_PAGES.length];
    const stats = basePages[template.page - 1];
    pages.push({
      ...stats,
      page: p,
      cost: template.cost,
    });
  }
  return pages;
}

const DPS_BASE_1_TO_11 = [
  { page: 1,  cost: 570,  hp: 7176,  atk: 1488, def: 1488, spd: 1104, atkPct: 25, defPct: 25, hpPct: 20, spdPct: 20, dmgBoost: 1, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 2,  cost: 2448, hp: 14760, atk: 3096, def: 3024, spd: 2402, atkPct: 45, defPct: 40, hpPct: 35, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 3,  cost: 3536, hp: 18576, atk: 3440, def: 3698, spd: 2814, atkPct: 30, defPct: 45, hpPct: 45, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 4,  cost: 4080, hp: 21168, atk: 4309, def: 4208, spd: 3239, atkPct: 45, defPct: 40, hpPct: 40, spdPct: 35, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 5,  cost: 4692, hp: 21168, atk: 4309, def: 4208, spd: 3239, atkPct: 45, defPct: 40, hpPct: 40, spdPct: 35, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 6,  cost: 5440, hp: 24768, atk: 4830, def: 4830, spd: 3731, atkPct: 40, defPct: 40, hpPct: 45, spdPct: 35, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 7,  cost: 6256, hp: 24768, atk: 4945, def: 4600, spd: 3822, atkPct: 45, defPct: 30, hpPct: 45, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 8,  cost: 6800, hp: 23616, atk: 4830, def: 4945, spd: 3822, atkPct: 40, defPct: 45, hpPct: 35, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 9,  cost: 7344, hp: 24768, atk: 4830, def: 4830, spd: 3731, atkPct: 40, defPct: 40, hpPct: 45, spdPct: 35, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 10, cost: 7888, hp: 23040, atk: 4945, def: 4830, spd: 3913, atkPct: 45, defPct: 40, hpPct: 30, spdPct: 45, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
  { page: 11, cost: 8432, hp: 23616, atk: 4830, def: 4945, spd: 3822, atkPct: 40, defPct: 45, hpPct: 35, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 2, accuracy: 2, blockRate: 0 },
];

const TANK_BASE_1_TO_11 = [
  { page: 1,  cost: 570,  hp: 7176,  atk: 1488, def: 1488, spd: 1104, atkPct: 25, defPct: 25, hpPct: 20, spdPct: 20, dmgBoost: 0, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 2,  cost: 2448, hp: 14400, atk: 3096, def: 3024, spd: 2460, atkPct: 45, defPct: 40, hpPct: 30, spdPct: 45, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 3,  cost: 3536, hp: 18576, atk: 3612, def: 3526, spd: 2814, atkPct: 40, defPct: 35, hpPct: 45, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 4,  cost: 4080, hp: 20664, atk: 4309, def: 4208, spd: 3318, atkPct: 45, defPct: 40, hpPct: 35, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 5,  cost: 4692, hp: 20664, atk: 4309, def: 4208, spd: 3318, atkPct: 45, defPct: 40, hpPct: 35, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 6,  cost: 5440, hp: 24768, atk: 4830, def: 4945, spd: 3640, atkPct: 40, defPct: 45, hpPct: 45, spdPct: 30, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 7,  cost: 6256, hp: 24768, atk: 4715, def: 4830, spd: 3822, atkPct: 35, defPct: 40, hpPct: 45, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 8,  cost: 6800, hp: 24192, atk: 4715, def: 4945, spd: 3822, atkPct: 35, defPct: 45, hpPct: 40, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 9,  cost: 7344, hp: 24768, atk: 4830, def: 4945, spd: 3640, atkPct: 40, defPct: 45, hpPct: 45, spdPct: 30, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 10, cost: 7888, hp: 24192, atk: 4715, def: 4830, spd: 3913, atkPct: 35, defPct: 40, hpPct: 40, spdPct: 45, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
  { page: 11, cost: 8432, hp: 24192, atk: 4715, def: 4945, spd: 3822, atkPct: 35, defPct: 45, hpPct: 40, spdPct: 40, dmgBoost: 0, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 2 },
];

const SUP_BASE_1_TO_11 = [
  { page: 1,  cost: 570,  hp: 7176,  atk: 1488, def: 1488, spd: 1104, atkPct: 25, defPct: 25, hpPct: 20, spdPct: 20, dmgBoost: 1, dmgReduction: 0, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 2,  cost: 2448, hp: 15120, atk: 3096, def: 3024, spd: 2344, atkPct: 45, defPct: 40, hpPct: 40, spdPct: 35, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 3,  cost: 3536, hp: 18576, atk: 3526, def: 3612, spd: 2814, atkPct: 35, defPct: 40, hpPct: 45, spdPct: 40, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 4,  cost: 4080, hp: 20160, atk: 4309, def: 4208, spd: 3397, atkPct: 45, defPct: 40, hpPct: 30, spdPct: 45, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 5,  cost: 4692, hp: 20160, atk: 4309, def: 4208, spd: 3397, atkPct: 45, defPct: 40, hpPct: 30, spdPct: 45, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 6,  cost: 5440, hp: 24768, atk: 4830, def: 4715, spd: 3822, atkPct: 40, defPct: 35, hpPct: 45, spdPct: 40, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 7,  cost: 6256, hp: 24768, atk: 4830, def: 4715, spd: 3822, atkPct: 40, defPct: 35, hpPct: 45, spdPct: 40, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 8,  cost: 6800, hp: 24768, atk: 4600, def: 4945, spd: 3822, atkPct: 30, defPct: 45, hpPct: 45, spdPct: 40, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 9,  cost: 7344, hp: 24768, atk: 4715, def: 4830, spd: 3822, atkPct: 40, defPct: 35, hpPct: 45, spdPct: 40, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 10, cost: 7888, hp: 23616, atk: 4830, def: 4830, spd: 3913, atkPct: 40, defPct: 40, hpPct: 35, spdPct: 45, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
  { page: 11, cost: 8432, hp: 24768, atk: 4600, def: 4945, spd: 3822, atkPct: 30, defPct: 45, hpPct: 45, spdPct: 40, dmgBoost: 1, dmgReduction: 1, critRate: 0, accuracy: 0, blockRate: 0 },
];

export const PET_TREES = {
  dps: build30Pages(DPS_BASE_1_TO_11),
  tank: build30Pages(TANK_BASE_1_TO_11),
  sup: build30Pages(SUP_BASE_1_TO_11),
};
