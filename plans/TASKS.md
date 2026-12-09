# Outshot - Tasks

Implementation task list for **Outshot**, a phone-first (Android/iOS) web app that helps darts players who struggle with pro checkouts by learning their real level from actual throws.

Sources:
- `plans/checkout-advisor-plan.md` (original brief)
- `plans/checkout-advisor-implementation-plan.md` (previous implementation plan)
- `AGENTS.md` (project rules/demands)
- User vision reset (2026-12-08): welcome/baseline flow, 501 vs CPU, inferred aim (no aim input), personalized checkout cheatsheet.

Status legend:
- `-- [ ]` not done
- `-- [x]` done

## Product vision (locked)

- **Goal:** help darts players who struggle to hit pro checkouts by recommending checkouts based on their actual thrown darts.
- **Core mechanic:** the app does **not** ask what the player aimed at. It infers a likely intended target from score/game situation and compares that guess to the actual dart entered.
- **Flow:** first open -> welcome -> baseline (throw random suggested segments) -> home. Player can play 501 (single in, double out) vs CPU; app tracks darts especially on finishes. After enough 501 matches, app gives personalized checkout opinion.
- **Cheatsheet:** personalized checkout routes are stored in a separate Cheatsheet view (details later).
- **Reuse:** keep existing dartboard/scoring math and sigma/accuracy-relevant systems; do not reuse old visuals.

## Keep / clear rule

**Keep (math/domain foundations):**
- `src/domain/board.ts` (mm geometry, segment scoring, coordinate/sector math)
- `src/domain/targets.ts` (target definitions)
- `src/domain/simulate.ts` (sigma/normal sampling)
- `src/domain/hitTables.ts` (hit probability tables)
- `src/domain/solver.ts` (checkout solver)
- `src/domain/proRoutes.ts` (pro checkout reference)
- `src/types/darts.ts` (core types)
- `src/storage/localStore.ts` (local persistence base; evolve schema)

**Clear/replace:**
- Old MVP UI/screens and old board visual component.
- Old copy/flows that conflict with the new vision.
- Keep project as lean as possible while preserving math/sigma systems.

## Phase 0 - Reset + homescreen-first foundation

**What to build**
- Clean old MVP UI and rebuild around the new vision.
- Keep math/sigma domain logic.
- Build the new M3 phone-first homescreen first so progress is visible immediately.
- Set up navigation shell for Welcome, Baseline, Home, 501 Match, Cheatsheet.

**Tasks**
-- [x] Audit and keep math/sigma domain files (`board`, `targets`, `simulate`, `hitTables`, `solver`, `proRoutes`, `types`, storage base).
-- [x] Clear old MVP UI/visuals (replace old App flow, remove old dartboard visual component/unused starter assets).
-- [x] Rewrite TASKS.md to match the new vision.
-- [x] Create app shell/navigation for Home, Welcome, Baseline, 501 Match, Cheatsheet.
-- [x] Implement in-app back-button/history behavior (back returns to previous in-app screen; no unintended app close at root).
-- [x] Build **Homescreen first** (M3, phone-first): Outshot branding, status, and CTAs for Baseline / Play 501 / Cheatsheet.
-- [x] Add safe-area handling and touch-friendly controls (>=48dp targets).
-- [x] Create/update `plans/progress.md` for the reset and homescreen-first milestone.
-- [ ] Capture homescreen screenshot (`docs/screenshots/m0-home.png`) and do manual phone/desktop visual verification.

## Phase 1 - Welcome + first-run baseline

**What to build**
- First-open welcome screen explaining Outshot.
- Baseline flow that suggests random board segments to throw at and records actual results.
- Initial accuracy profile from baseline throws.

**Tasks**
-- [x] Add first-run state (localStorage) and route first-time users to Welcome.
-- [x] Build Welcome screen (M3): explains app purpose and prompts user to start baseline.
-- [x] Build Baseline screen with random suggested segment prompts.
-- [x] Build touch-friendly dart input pad (single/double/triple, 1-20, single bull, bull, miss).
-- [x] Record baseline samples (suggested target, actual entered dart, timestamp).
-- [x] Compute/store initial sigma/accuracy profile from baseline (reuse sigma logic).
-- [x] Mark baseline complete and route to Home; allow baseline retake.
-- [ ] Capture screenshot(s) and do manual phone/desktop visual verification.

## Phase 2 - 501 match vs CPU

**What to build**
- Playable 501 game (single in, double out, standard rules) against a CPU opponent.
- Dart-by-dart score entry using the input pad.

**Tasks**
-- [x] Create pure 501 game engine domain module (score state, turns, busts, double-out, leg win).
-- [x] Implement simple CPU opponent behavior for full playable matches.
-- [x] Build 501 Match screen (scores remaining, current visit, darts left, turn indicator, feedback).
-- [x] Integrate input pad for 3-dart visits with undo/edit before confirm.
-- [x] Handle checkout/bust edge cases correctly (inner bull counts as double for checkout).
-- [x] Persist match state/history needed for learning and resume-safe UX.
-- [ ] Capture screenshot(s) and do manual phone/desktop visual verification.

## Phase 3 - Aim inference + accuracy learning

**What to build**
- Calculated-guess system that infers intended target from score/situation.
- Comparison logging (inferred aim vs actual dart) to improve player profile.

**Tasks**
-- [x] Create aim-inference domain module (score + darts left + game context -> likely intended target).
-- [x] Prioritize finish situations for high-value learning; support non-finish heuristics.
-- [x] Log comparison records without requiring user to specify aim.
-- [x] Feed records into sigma/accuracy model updates (reuse/adapt existing math).
-- [x] Define confidence/sample thresholds (enough 501 matches/checkout attempts before personalized opinion).
-- [x] Show learning status in UI (collecting data / ready).
-- [ ] Capture screenshot(s) and do manual phone/desktop visual verification.

## Phase 4 - Personalized checkout recommendations

**What to build**
- Personalized checkout routes based on learned accuracy profile.
- Comparison against pro routes.

**Tasks**
-- [x] Connect learned profile to hit tables/solver for personalized checkout probabilities.
-- [x] Generate full-route checkout recommendations (not first dart only).
-- [x] Compare personalized route vs pro route using same player model.
-- [x] Gate recommendations until minimum data threshold is met; show clear progress state.
-- [x] Explain recommendations in plain language ("based on your actual throws").
-- [ ] Capture screenshot(s) and do manual phone/desktop visual verification.

## Phase 5 - Checkout cheatsheet view

**What to build**
- Separate Cheatsheet view that stores/shows personalized checkout routes.

**Tasks**
-- [x] Build Cheatsheet screen (separate view) with phone-friendly route cards/list.
-- [x] Show locked/empty state before enough data is collected.
-- [x] Show personalized routes once unlocked; include pro reference where helpful.
-- [x] Add basic grouping/filtering for common finishes (details can evolve later).
-- [x] Persist cheatsheet-relevant data locally.
-- [ ] Capture screenshot(s) and do manual phone/desktop visual verification.

## Phase 6 - Polish, persistence, and release readiness

**What to build**
- M3 polish, robust localStorage, and static deploy readiness.

**Tasks**
-- [x] Finalize versioned localStorage schema (`outshot.*.v1+`) for profile, baseline, matches, settings.
-- [x] Add safe parse/migration/reset for corrupted or old data.
-- [ ] Final M3 visual pass (tokens, contrast, focus, motion, typography).
-- [x] Verify in-app back behavior across all screens/dialogs/states.
-- [ ] Validate on phone-width and desktop viewports (Android/iOS-focused).
-- [x] Run `npm run typecheck` and `npm run build`.
-- [x] Update README for new vision/flow and GitHub Pages deploy.
-- [ ] Capture final screenshots and update `plans/progress.md`.

## Cross-cutting rules (always)

-- [ ] Visual-first: every slice produces a visible runnable UI result.
-- [ ] No backend; all computation/storage is client-side (`localStorage` only).
-- [ ] Reuse existing math/sigma systems where relevant; do not rebuild scoring geometry from scratch.
-- [ ] No aim-input requirement; aim is inferred by the app.
-- [ ] Phone back never closes app when there is previous in-app state.
-- [ ] Any agent idea requires explicit user consent before implementation.
-- [ ] Update `plans/progress.md` and `docs/screenshots/` after each milestone.

