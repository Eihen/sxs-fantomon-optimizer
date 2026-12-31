export const CHANGELOG = [
  {
    id: "2026-12-31",
    date: "2026-12-31",
    title: "Tiered stat priorities, scoring updates & Changelog",
    highlights: [
      "Stat priorities now use Main, Secondary, and Low tiers with order boosts.",
      "Scoring updates handle percentage aptitude nodes and normalize stats by page value.",
      "Added a Changelog page and update banner, with unified navigation across pages.",
    ],
    changes: [
      "Replaced the flat stat priority list with Main (1.00×), Secondary (0.25×), and Low (0.05×) tiers plus within-tier ordering boosts.",
      "Switched scoring to page-normalized stat references before applying priority weights.",
      "Updated flat stat formulas so percentage aptitude nodes scale base stats correctly.",
      "Added a Changelog page and an update banner for returning visitors.",
      "Unified the header, width, and navigation across the Calculator, Check My Math, and Changelog pages.",
    ],
  },
  {
    id: "2026-12-30",
    date: "2026-12-30",
    title: "Aptitude tracking, material pooling & setup comparison",
    highlights: [
      "Record completed aptitude pages, full nodes, and partial node levels per Fantomon.",
      "Pool bag and invested materials by role; compare your current setup against #1.",
      "Apply optimized allocations and see the next breakpoints for each role.",
    ],
    changes: [
      "Added a per-Fantomon aptitude editor with completed pages, full nodes, partial nodes at levels 1–9, and automatic page rollover.",
      "Combined bag leftovers with materials invested across all pets in each role to compute role budgets.",
      "Added a current-setup comparison using recorded completed pages and the best fixed-page Main + 3 Sides arrangement.",
      "Added breakpoint recommendations and Apply buttons that preserve role budgets and partial nodes on unchanged pages.",
    ],
  },
  {
    id: "2026-12-27",
    date: "2026-12-27",
    title: "Initial release & shareable setup links",
    highlights: [
      "Optimize Main + 3 Side slots and aptitude pages across role material budgets.",
      "Verified level-181 base stats, weighted scoring, runner-ups, and insights.",
      "Compact share links encode settings and ignore saved localStorage.",
    ],
    changes: [
      "Released the Fantomon Synchro & Aptitude Optimizer with roster controls, synchro values, material budgets, and role-based optimization.",
      "Added Hero #1 results, runner-ups #2–#5, next breakpoints, and side-by-side comparison insights.",
      "Added verified level-181 base stats and rarity-specific flat and percentage quality multipliers.",
      "Added compact shareable setup links that preserve settings and ignore saved localStorage when opened.",
      "Added the Check My Math documentation page with formulas, constants, value tables, and references.",
    ],
  },
];
