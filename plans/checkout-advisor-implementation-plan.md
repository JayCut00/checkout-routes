# Outshot — Implementation Plan

## Product name

**Outshot**

## Goal

Build **Outshot**, a web app that suggests the dart checkout route that gives _the user_ the best chance, based on their own throwing accuracy. The app compares the personalized route against the standard pro-chart route and shows the percentage chance for each, making the difference visible.

Source brief: `plans/checkout-advisor-plan.md`.

## Product constraints

- **No backend.** All computation runs in the browser.
- **Persistence:** `localStorage` only (profile, practice history, settings).
- **Core visualization:** SVG dartboard with real dartboard measurements in mm.
- **Platform:** static web app; must work well on a phone (used standing at a dartboard).
- **Deploy target:** GitHub Pages.

## Current repo state

The workspace is a fresh Vue 3 + Vite + TypeScript scaffold:

- `src/main.ts` mounts `App.vue`
- `src/App.vue` is the default placeholder
- `vite.config.ts` uses `@vitejs/plugin-vue`
- `package.json` scripts: `dev`, `typecheck`, `build`, `preview`
- no domain logic, no tests, no routing

The original brief describes “a single HTML page with plain JavaScript”. This plan adapts that intent to the existing scaffold while preserving the no-backend/static constraint.

## Stack decision (confirm before implementation)

**Recommended (default for this plan): keep Vue 3 + Vite + TypeScript.**

- Use **plain TypeScript modules** for the dartboard model, simulation, hit tables, and solver (no framework dependency). This keeps the core logic testable and portable.
- Use **Vue** only for UI state, rendering, and interaction.
- Keep the build static (`vite build`) for GitHub Pages.
- Rationale: fits the existing repo, gives type safety for geometry/solver math, and supports modular growth without adding a backend.

**Alternative (literal brief):** replace the scaffold with a single `index.html` + plain JS. Simpler, but discards the working build setup and makes typed modularization harder. Only choose this if simplicity is valued over maintainability.

**Non-negotiables either way:** client-only, SVG dartboard, localStorage, static deploy.

## Design language — Material 3 (M3)

The UI should follow **Material Design 3** principles, applied pragmatically for a lightweight static app.

### M3 direction

- **Design tokens via CSS custom properties** (M3 roles): `primary`, `on-primary`, `primary-container`, `surface`, `surface-variant`, `on-surface`, `outline`, `error`, etc. Support light theme by default; dark theme as a follow-up token set if time allows.
- **Typography:** M3-inspired type scale (display/headline/title/body/label) using a clean sans-serif (system/Roboto-compatible). Clear numeric hierarchy for scores and percentages.
- **Shape:** rounded corners consistent with M3 (cards/panels ~12–16px, inputs/buttons ~20–28px/pill where appropriate).
- **Elevation/surfaces:** use M3 surface tones and subtle elevation/borders rather than heavy shadows.
- **Components (M3-style, lightweight):**
  - filled/tonal buttons for primary actions (Simulate, Save profile, Calculate)
  - outlined text fields / segmented controls for score, darts left, target selection
  - cards for recommendation, comparison, and practice stats
  - slider for sigma
  - chips for target/kind filters
  - progress indicator for table/solver recomputation
  - snackbar/inline status for save/validation feedback
- **Icons:** Material Symbols (SVG) where useful (target, refresh, save, info, chevron). Keep icon usage minimal.
- **Motion:** subtle, purposeful transitions (panel reveal, value changes, overlay toggles); respect `prefers-reduced-motion`.
- **Accessibility:** WCAG-conscious contrast, visible focus rings, keyboard-operable controls, labels for inputs, touch targets >= 48dp on mobile.

### Implementation approach

- Prefer **M3 tokens + custom Vue components/CSS** over a heavy component framework.
- Optionally evaluate `@material/web` only for specific controls if it does not bloat the build or fight Vue ergonomics; default to plain CSS tokens/components.
- Keep the dartboard SVG colors functional and readable; do not force M3 palette onto the board if it harms recognizability. The board should look like a dartboard, while the surrounding UI uses M3.

## Visual-forward development & progress tracking

Development is **visual-first**: every milestone must produce something visible in the browser. No long stretches of invisible logic without a UI surface.

### Rules

1. **Vertical slices:** each phase ends with a runnable visual deliverable (`npm run dev` shows progress).
2. **Visible state:** new logic is exposed through the UI (debug panel, overlay, stats, labels) before being hidden behind polish.
3. **Real board early:** the SVG dartboard is built in Phase 1 and becomes the shared canvas for simulation, practice, and route overlays.
4. **Progress is tracked in two places:**
   - **In-app Progress panel/tab** (dev-facing, can remain behind a small toggle): shows milestones, status (`not started` / `in progress` / `done`), and the current active phase.
   - **`plans/progress.md`** in the repo: checklist with dates/notes and screenshot links/paths.
5. **Screenshot checkpoints:** capture a screenshot at each milestone and store under `docs/screenshots/` (or `public/progress/` if we want them in-repo for README). Reference them in `plans/progress.md`.
6. **Definition of done includes a visual check:** a phase is not done until its acceptance UI is manually verified on desktop and a phone-width viewport.

### Progress artifact format (`plans/progress.md`)

```md
# Progress

| Milestone      | Status      | Visual deliverable                    | Screenshot                    | Notes |
| -------------- | ----------- | ------------------------------------- | ----------------------------- | ----- |
| M1 Board model | done        | Clickable SVG board + segment readout | docs/screenshots/m1-board.png |       |
| M2 Simulation  | in progress | Hit dots + sigma slider               | docs/screenshots/m2-sim.png   |       |

...
```

## Proposed structure

```text
src/
  main.ts
  style.css                  # M3 tokens + base styles
  App.vue                    # app shell / navigation
  types/
    darts.ts                 # Segment, AimTarget, ThrowModel, Profile, etc.
  domain/
    board.ts                 # geometry constants + pointToSegment + coordinate transforms
    targets.ts               # 62 aim targets + aim-point coordinates
    simulate.ts              # RNG, normal sampling, simulateThrow
    hitTables.ts             # build/cache hit distributions per target
    solver.ts                # checkout DP + setup-shot scoring
    proRoutes.ts             # standard pro checkout chart for comparison
    profile.ts               # sigma/bias fitting, defaults, validation
  storage/
    localStore.ts            # versioned localStorage load/save/migrate
  components/
    DartboardSvg.vue         # board rendering + click/overlay coordinates
    ScorePanel.vue           # score/darts-left input + recommendation
    PracticePanel.vue        # calibration flow
    ProgressPanel.vue        # visual milestone/progress tracker (dev aid)
    RouteOverlay.vue         # numbered route arrows/markers (or integrated into DartboardSvg)
  composables/
    useAdvisor.ts            # app state, recompute orchestration
  workers/ (optional)
    hitTableWorker.ts        # off-main-thread hit-table build
docs/
  screenshots/               # milestone screenshots
plans/
  checkout-advisor-plan.md               # original brief
  checkout-advisor-implementation-plan.md
  progress.md                            # visual progress log
```

Keep `domain/` pure and framework-free. Components/composables own UI state and persistence.

## Core data model

```ts
type Ring =
  | "miss"
  | "single-inner"
  | "single-outer"
  | "triple"
  | "double"
  | "outer-bull"
  | "inner-bull";

type Segment = {
  bed: number; // 1-20, 25, 50, 0
  ring: Ring;
  score: number; // total score value
  isDouble: boolean;
  isBull: boolean;
  label: string; // "T20", "D16", "S5", "OB", "IB", "Miss"
};

type PointMm = { x: number; y: number }; // board center = (0,0), +y up (math) mapped to SVG y-down

type AimId = string; // "T20" | "D16" | "S20" | "OB" | "IB" etc.

type AimKind = "single" | "triple" | "double" | "outer-bull" | "bull";

type AimTarget = {
  id: AimId;
  label: string;
  point: PointMm;
  kind: AimKind;
};

type ThrowModel = {
  sigmaMm: number;
  biasMm: PointMm;
  sigmaByKind?: Partial<Record<AimKind, number>>;
};

type HitTable = {
  aimId: AimId;
  sigmaKey: string;
  samples: number;
  bySegment: Record<string, number>;
  outcomes: Array<{ segmentKey: string; segment: Segment; prob: number }>;
};

type RouteStep = {
  dart: number; // 1-based within visit
  aim: AimId;
  finishProbBefore: number;
  note?: string;
};

type CheckoutPolicy = {
  score: number;
  dartsLeft: number;
  bestAim: AimId | null;
  finishProb: number;
  line: RouteStep[]; // nominal line (assumes intended/common hits)
};

type PracticeSample = {
  id: string;
  aimId: AimId;
  aimPoint: PointMm;
  landedPoint: PointMm;
  landedSegment: Segment;
  timestamp: string;
};

type Profile = {
  version: 1;
  model: ThrowModel;
  practice: PracticeSample[];
  updatedAt: string;
};
```

Notes:

- Use canonical segment keys (`T20`, `S3`, `D16`, `25`, `50`, `0`) for table/solver maps.
- Keep **mm** as the source of truth; SVG units are a view transform.
- The solver returns an optimal _policy_; the UI may display a nominal line but should explain it is probabilistic.

## Phase-by-phase plan

### Phase 1 — Dartboard model (visual foundation)

**Outcome:** a correct, clickable SVG dartboard.

- **Geometry constants (mm):**
  - inner bull radius: `6.35`
  - outer bull radius: `15.9` (use 16mm as practical outer edge per brief; confirm)
  - treble ring: `99–107`
  - double ring: `162–170`
  - board edge / miss boundary: `170`
- **Board layout:** standard order clockwise from top: `20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5`. Angle 0 at top; each sector 18°.
- **Coordinate mapping:** `svgPoint -> boardMm` and inverse. Handle SVG y-down vs board y-up; center board in a square `viewBox`.
- **`pointToSegment(xMm, yMm)`:**
  - `r = hypot(x,y)`, `theta = atan2(x, -y)` normalized to `[0, 2π)`.
  - if `r <= 6.35` => inner bull (`50`, double)
  - else if `r <= 16` => outer bull (`25`)
  - else if `r > 170` => miss (`0`)
  - sector index = `floor((theta + 9°) / 18°) % 20`
  - ring by radius: double `162–170`, outer single `107–162`, treble `99–107`, inner single `16–99`
  - return `{ bed, ring, score, isDouble, isBull, label }`
- **SVG rendering:** draw rings/sectors/number labels from data. Make segments individually identifiable (for hover/click/highlight).
- **Interaction:** click board => show/console-log resolved segment.
- **Visual deliverable:** dartboard fills main view; clicked segment is highlighted and labeled in a side/bottom M3 card.
- **Acceptance:**
  - clicking any visible bed reports the expected label
  - bull/double/treble boundaries verified manually
  - board renders correctly on mobile width

### Phase 2 — Throw simulation

**Outcome:** visible dart dispersion model.

- **Sampling:** Box-Muller normal offset; guard `u1 === 0`.
- **`simulateThrow(aimPoint, model)`:** sample `(dx,dy)` with sigma (+ optional bias), compute landing point, resolve with `pointToSegment`.
- **Determinism:** optional seeded RNG for debug; default random.
- **UI:** aim selector (default T20), sigma slider (e.g. 2–60mm), run/reset controls, draw hit dots on board colored by outcome.
- **Stats:** hit count, % by outcome class (treble/single/double/bull/miss), and specific target hit rate.
- **Visual deliverable:** animated/static scatter plot of 1,000 throws on the board; slider visibly changes spread.
- **Acceptance:** increasing sigma spreads hits; low sigma clusters near intended target.
- **difficulty:** level selector(beginner/pub/league/pro) which set sigma.

### Phase 3 — Hit tables

**Outcome:** probability tables per target, recomputed when accuracy changes.

- **Targets (62):** 20 singles + 20 trebles + 20 doubles + outer bull + inner bull.
- **Aim point convention (explicit):**
  - Treble/double: center radius of ring (`103mm`, `166mm`) at sector center angle.
  - Bulls: `(0,0)`.
  - Singles: **outer-single center (`134.5mm`)** by default (largest/most realistic area). Document choice.
- **Build:** for each target simulate `N = 5000` throws (config constant); aggregate counts by canonical segment key.
- **Cache:** in-memory keyed by `sigmaKey = round(sigma) + bias + kindSigmas + modelVersion + N`.
- **Persistence:** optional localStorage cache only if payload is small; prefer rebuild on load/change (5k × 62 is manageable) with a visible progress state.
- **Performance:** if rebuild causes jank, use a Web Worker (`workers/hitTableWorker.ts`) or chunked computation with progress updates.
- **Visual deliverable:** table/progress indicator (“Building hit tables…”) and a small debug view showing top outcomes for selected aim.
- **Acceptance:** tables exist for all 62 targets; changing sigma changes probabilities; UI remains responsive.

### Phase 4 — Route solver

**Outcome:** optimal checkout policy for a score and darts-left state.

- **Rules:**
  - double out
  - bust if score < 0, score == 1, or score reaches 0 without a double
  - bust ends the visit (remaining darts do not score)
- **State:** `P(score, dartsLeft)` = max checkout probability this visit.
- **Transition:**
  - for aim `a`, `P = Σ p(outcome|a) * V(score, dartsLeft, outcome)`
  - `V`: bust => 0; checkout (`remaining == outcome.score && outcome.isDouble`) => 1; valid non-finish => `P(score - outcome.score, dartsLeft - 1)`; else 0
  - `P(score, 0) = 0`
- **DP:** memoize by `(score, dartsLeft)`. Compute bottom-up for `dartsLeft = 1..3`, scores `2..170` (and on-demand for others). Cache by sigma/model key.
- **Output:** best aim per state, finish probability, and nominal line. Represent as a **policy**:
  - primary recommendation: “Aim X now (Y% to finish this visit)”
  - nominal next steps for intended/common hits
- **Visual deliverable:** score input + darts-left selector + “Best route” card with probabilities.
- **Acceptance:**
  - known cases: `2 -> D1`, `32 -> D16`, `40 -> D20`, `50 -> IB` (confirm bull-as-double rule)
  - bust rules never suggest impossible finishes
  - invalid/bust-only scores handled clearly

### Phase 5 — Setup shots

**Outcome:** useful suggestions when checkout is not possible.

- **Trigger:** when best finish probability is 0 (or score cannot be finished in remaining darts).
- **Evaluation:** for each candidate aim, compute expected next-visit value of leave: `E[Q(leave)]`, where `Q(s) = P(s, 3)`.
- **Bust handling:** if a simulated outcome busts the visit, value = `Q(startScoreBeforeVisit)` (score resets to pre-visit score).
- **Selection:** maximize expected `Q(leave)`; report target leave and rationale (e.g. “Aim S20 to leave 32 (D16), next-visit checkout X%”).
- **Range:** support setup evaluation for scores up to at least 501; memoize `Q(s,3)`.
- **Visual deliverable:** “No checkout — best setup” card with expected leave and next-visit %.
- **Acceptance:** common impossible states produce sensible setup advice, not dead ends.

### Phase 6 — Measure your own accuracy

**Outcome:** personalized throw model from real dart practice.

- **Practice mode:** pick target, show marker, throw real dart, click landing location on board.
- **Captured sample:** aim id/point, landed point (mm), resulting segment, timestamp.
- **Model fitting:**
  - bias = mean(actual - aim) vector
  - sigma = `sqrt(meanSquaredRadialError / 2)` for isotropic normal (also display x/y spread)
  - per-kind sigma (`single/triple/double/bull/outer-bull`) when enough samples per kind; otherwise fall back to global sigma
- **Controls:** undo last dart, clear practice data, minimum-sample warning before applying (target ~30 darts).
- **Visual deliverable:** practice panel with target picker, live click markers, running sigma/bias readout, “Apply profile” action.
- **Acceptance:** consistent clicks produce stable sigma/bias; applying profile updates simulation/solver.

### Phase 7 — Main screen

**Outcome:** the “why this app exists” comparison.

- **Inputs:** remaining score (2–501), darts left (1–3), active profile.
- **Outputs:**
  - **Your best route** (personalized) with finish %.
  - **Pro chart route** with finish % _for your model_.
  - **Difference highlight** when routes differ (delta in % and different first target/line).
- **Pro chart source:** built-in standard checkout table for common finishes (2–170) with preferred routes; explicit fallback when no chart entry exists. Source shown in UI.
- **States:** invalid score, bust-only, no checkout/setup, checkout available.
- **Visual deliverable:** polished M3 main screen with two comparison cards and board overlay.
- **Acceptance:** entering a score/darts shows both routes and a clear delta; different sigma profiles can change the recommendation.

### Phase 8 — Visuals

**Outcome:** route and dispersion become easy to understand at a glance.

- **Route overlay:** numbered arrows/markers on SVG from current target to next target(s); distinguish primary line and alternatives.
- **Heatmap mode:** show where darts land for selected aim (sampled points with opacity or density grid). Toggle on/off.
- **Legend:** outcome colors, target marker, practice clicks, recommended/pro route colors.
- **Mobile usability:** large touch targets, readable labels, no hover-only interaction.
- **Visual deliverable:** board overlay + heatmap toggle + legend integrated into main/practice views.
- **Acceptance:** overlays align with board coordinates; heatmap reflects selected sigma/profile.

### Phase 9 — Save, polish, publish

**Outcome:** reliable, shareable static app.

- **Persistence (`localStorage`):**
  - `outshot.profile.v1` — model + practice samples
  - `outshot.settings.v1` — last score/darts, UI toggles
  - versioned keys, safe parse, migration/fallback defaults
- **Polish:** loading/recompute states, input validation, reset-profile action, help text explaining sigma/bias, empty states.
- **Layout:** mobile-first; usable standing at a board (big controls, high contrast, minimal scrolling).
- **README:** what it does, how calibration works, maths summary (normal model, hit tables, DP), screenshots, local dev, GitHub Pages deploy.
- **Publish:** configure Vite `base` for GitHub Pages if needed; add deploy workflow or documented manual deploy steps.
- **Visual deliverable:** final responsive UI + README screenshots/GIFs.
- **Acceptance:** reload preserves profile/settings; static build deploys on GitHub Pages; phone-width layout is usable.

## Key algorithms / details to get right

- **Angle convention:** define once and test. Use `theta = atan2(x, -y)` so 0 is top (20 sector center), increasing clockwise.
- **Sector boundaries:** use half-sector offset (`+9°`) before indexing; verify 5/20 and 20/1 boundaries.
- **Bust semantics:** bust consumes the visit; solver must not award remaining-dart checkout probability after bust.
- **Bull finish rule:** inner bull (50) counts as double for double-out (standard darts). Confirm before implementation.
- **Policy vs line:** solver returns optimal policy; UI shows nominal line but must not imply deterministic outcomes.
- **Sigma model:** start isotropic; support bias vector. Per-kind sigma only when sample count threshold is met.
- **Numeric stability:** probabilities as floats; clamp tiny negatives; round for display only.
- **Performance:** cache hit tables and solver results by model key; avoid recomputing on every keystroke.

## Validation / QA

No test framework is currently installed. Minimum validation during implementation:

- **Domain smoke checks (manual or scripted):**
  - board mapping: center => `IB/50`, just outside center => `OB/25`, radius 103 at top => `T20`, radius 166 at top => `D20`, outside 170 => miss
  - boundary checks around sector edges and ring edges
  - simulation: tiny sigma clusters on target; large sigma spreads
  - solver: `2/D1 (1 dart)`, `32/D16`, `40/D20`, `50/IB`, impossible `1`
- **Optional (recommended):** add Vitest for pure `domain/` functions (board mapping, bust logic, DP). Keep UI manual.
- **Manual QA:** desktop + mobile viewport, localStorage reset/reload, sigma change recompute, practice apply/reset, route/pro comparison, no hover-only controls.
- **Visual QA per milestone:** screenshot captured and added to `plans/progress.md`.

## Risks / decisions to confirm

1. **Stack:** keep Vue + Vite + TypeScript (recommended) or convert to single plain-JS HTML file?
2. **Bull rule:** inner bull counts as double for double-out (assumed yes; confirm).
3. **Single-aim point:** outer-single center radius (`134.5mm`) for the 20 single targets (assumed yes).
4. **Pro route source:** hardcode a standard checkout chart (recommended for clarity) vs derive from a “pro sigma” model.
5. **Performance:** Web Worker for hit-table rebuilds, or chunked main-thread build (start simple, add worker if janky).
6. **Route display:** show optimal policy with key branches (recommended) vs only a nominal 3-dart line.

## Milestones (visual-first)

| Milestone                  | Scope                                                       | Visual deliverable                            | Done when                                           |
| -------------------------- | ----------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------- |
| M1 — Board foundation      | Types, geometry, `pointToSegment`, SVG board, click readout | Clickable dartboard with segment label        | Click mapping is correct on desktop/mobile          |
| M2 — Simulation & tables   | Throw model, scatter dots, sigma slider, hit tables         | Board shows simulated hits; stats update live | Sigma changes spread; tables built for 62 targets   |
| M3 — Solver                | Checkout DP, setup shots, pro chart comparison data         | Recommendation card with % and route          | Known checkouts/setup cases are correct             |
| M4 — Calibration & main UX | Practice mode, profile fit, main screen, overlays/heatmap   | Personalized vs pro comparison on board       | Different profiles produce visible different advice |
| M5 — Persist & publish     | localStorage, M3 polish, README, GitHub Pages               | Final responsive app + screenshots            | Reload-safe, deployable, phone-usable               |

## Implementation notes

- Start by building the M3 token base (`style.css`) and app shell so every next slice lands in a coherent UI.
- Keep domain logic independent so it can be unit-tested later without Vue mounting.
- Prefer small, visible increments: after each domain function, expose it in the UI.
- Update `plans/progress.md` and capture screenshots as milestones complete.
- Do not add a backend, external API dependency, or server-side storage.
