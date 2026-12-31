import { materialsToBudget } from "./fantomonLibrary.js";

/**
 * Aptitude page / node-level material cost mappings.
 *
 * Material tiers are expressed as blue / purple / orange:
 *   blue   (1 base unit)
 *   purple (4 base units)
 *   orange (16 base units)
 *
 * Every node has 10 levels. `nodeLevels` describes the material cost for one
 * node to take each level (level 1 through level 10). `materials` is the full
 * page cost, and `cost` is the base-unit total of that full page.
 *
 * Pages 12–30 reuse the page 9 / 10 / 8 templates in that order.
 */

const PAGE_COST_SOURCE = {
  1: {
    nodeCount: 19,
    materials: { blue: 418, purple: 38, orange: 0 },
    nodeLevels: [
      { blue: 2 },
      { blue: 2 },
      { blue: 2 },
      { blue: 2 },
      { blue: 3, purple: 1 },
      { blue: 2 },
      { blue: 2 },
      { blue: 2 },
      { blue: 2 },
      { blue: 3, purple: 1 },
    ],
  },
  2: {
    nodeCount: 34,
    materials: { blue: 1360, purple: 272, orange: 0 },
    nodeLevels: [
      { blue: 5 },
      { blue: 5 },
      { blue: 5 },
      { blue: 5 },
      { purple: 4 },
      { blue: 5 },
      { blue: 5 },
      { blue: 5 },
      { blue: 5 },
      { purple: 4 },
    ],
  },
  3: {
    nodeCount: 34,
    materials: { blue: 816, purple: 680, orange: 0 },
    nodeLevels: [
      { blue: 3, purple: 1 },
      { blue: 3, purple: 1 },
      { blue: 3, purple: 1 },
      { blue: 3, purple: 1 },
      { purple: 6 },
      { blue: 3, purple: 1 },
      { blue: 3, purple: 1 },
      { blue: 3, purple: 1 },
      { blue: 3, purple: 1 },
      { purple: 6 },
    ],
  },
  4: {
    nodeCount: 34,
    materials: { blue: 0, purple: 1020, orange: 0 },
    nodeLevels: [
      { purple: 2 },
      { purple: 2 },
      { purple: 2 },
      { purple: 2 },
      { purple: 7 },
      { purple: 2 },
      { purple: 2 },
      { purple: 2 },
      { purple: 2 },
      { purple: 7 },
    ],
  },
  5: {
    nodeCount: 34,
    materials: { blue: 340, purple: 544, orange: 136 },
    nodeLevels: [
      { blue: 1, purple: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, orange: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, purple: 2 },
      { blue: 1, orange: 2 },
    ],
  },
  6: {
    nodeCount: 34,
    materials: { blue: 544, purple: 680, orange: 136 },
    nodeLevels: [
      { blue: 2, purple: 2 },
      { blue: 2, purple: 2 },
      { blue: 2, purple: 2 },
      { blue: 2, purple: 2 },
      { purple: 2, orange: 2 },
      { blue: 2, purple: 2 },
      { blue: 2, purple: 2 },
      { blue: 2, purple: 2 },
      { blue: 2, purple: 2 },
      { purple: 2, orange: 2 },
    ],
  },
  7: {
    nodeCount: 34,
    materials: { blue: 0, purple: 1020, orange: 136 },
    nodeLevels: [
      { purple: 3 },
      { purple: 3 },
      { purple: 3 },
      { purple: 3 },
      { purple: 3, orange: 2 },
      { purple: 3 },
      { purple: 3 },
      { purple: 3 },
      { purple: 3 },
      { purple: 3, orange: 2 },
    ],
  },
  8: {
    nodeCount: 34,
    materials: { blue: 272, purple: 816, orange: 204 },
    nodeLevels: [
      { blue: 1, purple: 3 },
      { blue: 1, purple: 3 },
      { blue: 1, purple: 3 },
      { blue: 1, purple: 3 },
      { orange: 3 },
      { blue: 1, purple: 3 },
      { blue: 1, purple: 3 },
      { blue: 1, purple: 3 },
      { blue: 1, purple: 3 },
      { orange: 3 },
    ],
  },
  9: {
    nodeCount: 34,
    materials: { blue: 816, purple: 816, orange: 204 },
    nodeLevels: [
      { blue: 3, purple: 3 },
      { blue: 3, purple: 3 },
      { blue: 3, purple: 3 },
      { blue: 3, purple: 3 },
      { orange: 3 },
      { blue: 3, purple: 3 },
      { blue: 3, purple: 3 },
      { blue: 3, purple: 3 },
      { blue: 3, purple: 3 },
      { orange: 3 },
    ],
  },
  10: {
    nodeCount: 34,
    materials: { blue: 1088, purple: 884, orange: 204 },
    nodeLevels: [
      { blue: 4, purple: 3 },
      { blue: 4, purple: 3 },
      { blue: 4, purple: 3 },
      { blue: 4, purple: 3 },
      { orange: 3 },
      { blue: 4, purple: 3 },
      { blue: 4, purple: 3 },
      { blue: 4, purple: 4 },
      { blue: 4, purple: 4 },
      { orange: 3 },
    ],
  },
  11: {
    nodeCount: 34,
    materials: { blue: 816, purple: 1088, orange: 204 },
    nodeLevels: [
      { blue: 3, purple: 4 },
      { blue: 3, purple: 4 },
      { blue: 3, purple: 4 },
      { blue: 3, purple: 4 },
      { orange: 3 },
      { blue: 3, purple: 4 },
      { blue: 3, purple: 4 },
      { blue: 3, purple: 4 },
      { blue: 3, purple: 4 },
      { orange: 3 },
    ],
  },
};

function normalizeMaterials(materials = {}) {
  return {
    blue: Number(materials.blue) || 0,
    purple: Number(materials.purple) || 0,
    orange: Number(materials.orange) || 0,
  };
}

export const PAGE_COST_TEMPLATES = Object.fromEntries(
  Object.entries(PAGE_COST_SOURCE).map(([templateKey, spec]) => {
    const templatePage = Number(templateKey);
    const materials = normalizeMaterials(spec.materials);
    const nodeLevelCosts = spec.nodeLevels.map((levelMaterials, idx) => {
      const level = normalizeMaterials(levelMaterials);
      return {
        level: idx + 1,
        blue: level.blue,
        purple: level.purple,
        orange: level.orange,
        cost: materialsToBudget(level),
      };
    });
    return [
      templatePage,
      {
        templatePage,
        nodeCount: spec.nodeCount,
        materials,
        cost: materialsToBudget(materials),
        nodeLevelCosts,
      },
    ];
  })
);

/** Ordered template cycle used for pages 12–30. */
export const TREE_REPEAT_TEMPLATE_PAGES = [9, 10, 8];
