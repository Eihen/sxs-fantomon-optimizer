# Sword x Staff — Fantomon Synchro & Aptitude Optimizer

Access it here: https://eihen.github.io/sxs-fantomon-optimizer

Static ES-module calculator (no backend required, no build step). Serve over HTTP (e.g. `npx serve .` or `python -m http.server 8080`), then open `http://localhost:8080/`.

## Highlights
- Top 3-column responsive flex roster (DPS, Tank, Support) using rarity-colored names and all 19 Fantomons from `/pets`.
- Corrected stat formula: flat stats (`HP / ATK / DEF / SPD`) use `(slot + synchro) × (Base₀ + flatMult × flat_table) × (1 + pctMult × pct_table)`, with separate flat (`0.83 / 0.92 / 1.0`) and percent (`1.0 / 1.1 / 1.2`) quality multipliers for Epic / Legendary / Mythic.
- Manually verified level-181 base stats per rarity (a generic formula with stable values for all levels could not be verified), observed at 50% inheritance (0 synchro, 50% slot) and doubled to the full 100% baseline: Epic `105.6k HP / 21k ATK / 21k DEF / 16.92k SPD`, Legendary `158.6k / 31.6k / 31.6k / 25.2k`, Mythic `210k / 42.2k / 42.2k / 33.8k`. An in-UI disclaimer documents the level, verified 50% values, reasoning, and that they will be refined as more data is collected.
- Stat priority organizer split into **Main**, **Secondary**, and **Low priority** categories. Every stat is always in exactly one category; categories have substantial multipliers (`Main 1.0×`, `Secondary 0.25×`, `Low 0.05×`) and order within a category adds a smaller boost (`1.0×` at the top down to `0.8×` at the bottom). Move stats by dragging, with the ↑/↓ buttons to reorder, or with the category dropdown to move between groups.
- Preset buttons **Load DPS preset** and **Load Tank preset** apply tier layouts to the current priority (plain action buttons, not tabs), and the priority remains freely editable afterward:
  - **DPS:** Main: DMG Boost > Crit Rate > Accuracy > ATK · Secondary: SPD · Low: DMG Reduction > DEF > HP > Block Rate
  - **Tank:** Main: Block Rate > DMG Reduction > DEF > HP · Secondary: SPD · Low: DMG Boost > ATK > Crit Rate > Accuracy (flagged in the UI as a placeholder guess; better suggestions welcome)
- Scoring normalizes every stat into page-worth units before applying priority weights: each raw stat is divided by `STAT_REFERENCES[k]`, taken from the same page number (`STAT_REFERENCE_PAGE = 6`) across all three role trees (largest value on that page), then multiplied by the category multiplier and within-category order boost in `weights.js`. This prevents raw flat-stat magnitudes from overwhelming the priority order.
- Old saved flat-list priorities are migrated safely: exact old DPS/Tank preset orders load directly; other old saved priorities load DPS groups as a starting point and show a warning box with the previous order asking the user to review the new groups. Old custom share links are split into `4 / 1 / 4` groups and show the same review warning.
- Hero #1 card showing every invested Fantomon (`P1+`) per role, budget bars, and per-role inherited stat breakdowns.
- Runner-ups `#2–#5` shown under `#1` as compact comparison cards: raw score & inherited stats plus colored diffs vs `#1`.
- Next optimized breakpoints per role: the exact allocation step the role DP switches to as budget grows, with the shortfall needed and the following steps (including any page swaps).
- Side-by-side insight cards (shared comparison component) showing each alternative's raw score & stats and its diff from `#1`: full-budget greedy spread, capped-leader DP, and naive synchro slot ordering.
- Aptitude material costs are mapped per page template and per node level (`PAGE_COST_TEMPLATES` in `materialCosts.js`), including blue/purple/orange counts and base-unit costs. Each page in `PET_TREES` carries its template, node count, page materials, and 10 node-level costs; pages 12–30 follow the page `9 → 10 → 8` template cycle.
- Per-Fantomon aptitude editor: record completed pages, fully maxed nodes on the next page, and any number of partial nodes with individual levels `1–9`. Aptitude cost is computed from the page/node tables (`progression.js`), including automatic page rollover when all nodes on a page are maxed.
- Materials are split by role pool: enter leftover materials in the bag per role, and aptitude invested by each role's Fantomons is added automatically to compute total base-unit budgets.
- Current setup vs `#1` comparison uses the best Main + 3 Sides arrangement for the recorded completed pages, shows invested materials and page changes to reach `#1`, and adds a **Tips for my current setup** toggle alongside the `#1` breakpoint tips.
- Apply buttons on `#1`, runner-ups `#2–#5`, and every breakpoint tip update the configured completed pages and re-balance leftover bag materials (`applySetup.js`) so each role's total base-unit budget is preserved. Partial next-page nodes are kept when a pet's completed pages are unchanged; future tips that exceed the current budget report the added shortfall.
- Role DP results are memoized by role-local slot shares, and each bucket keeps a Pareto frontier so cheaper states are not dropped.
- Shareable settings links: **Copy Share Link** encodes the active roster, synchro values, per-role bag materials, per-Fantomon aptitude, preset, and custom priority into a compact URL hash (`#s=<base64url>`). Opening a shared link ignores saved `localStorage` settings; defaults and unchanged values are omitted to keep links short.
- GoatCounter analytics (`https://eihen.goatcounter.com/count`): standard pageviews count access volume, while custom events log shared setup opens (`/share/<canonical-code>`), calculated setups (`/calculate/<canonical-code>`), and aggregate Calculate/copy-share-link actions. Setup codes use the same compact share encoding and contain no personal data beyond the calculator settings.
- Second page `check-my-math.html` (linked from the main page) documents formulas, stable constant identifiers, catalog/tree value tables, reference sources, and in-game verified base values.
- Changelog page (`changelog.html`, backed by `changelog.js`) records user-facing updates. Returning visitors see a dismissible top banner for recent versions, with a link to the matching changelog entry; dismissal and impressions are tracked in a separate `localStorage` key.

## GitHub Pages

This site is ready to host directly from the repository root:

1. Push the repository contents to GitHub (default branch `main`).
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then select `main` and `/ (root)`.
4. Open `https://eihen.github.io/sxs-fantomon-optimizer`.

No build command, environment variables, or server is needed. All imports and links are relative, so the site works from a repository subpath. `.nojekyll` is included to bypass Jekyll processing.
