# Outshot Progress

Visual progress log for Outshot. Update this after each milestone/slice.

## How to use

- Status: `not started` | `in progress` | `done`
- Store milestone screenshots in `docs/screenshots/`.
- Naming convention: `docs/screenshots/m<phase>-<short-name>.png` (example: `m0-home.png`).
- Keep notes short and factual (what is visible, what was verified).

## Vision reset (2026-12-08)

Outshot is being rebuilt around the new flow:
- Welcome (first open) -> Baseline (random suggested segments) -> Home.
- 501 match vs CPU (single in, double out) with dart score input pad.
- App infers intended aim from score/situation (user never inputs aim).
- After enough 501 matches, app gives personalized checkout opinion.
- Personalized checkout routes live in a separate Cheatsheet view.

Kept: dartboard/scoring math and sigma/accuracy-relevant domain logic (`board`, `targets`, `simulate`, `hitTables`, `solver`, `proRoutes`, types, localStore base). Cleared/replaced: old MVP UI and board-visual component.

## Milestones

| Milestone | Status | Visual deliverable | Screenshot | Notes |
|---|---|---|---|---|
| M0 Reset + homescreen | done | New M3 phone-first homescreen + app shell/navigation | `docs/screenshots/m0-home.png` (pending) | Old MVP UI cleared; math/sigma domain kept. Dark charcoal + academia green + brass visual pass applied. |
| M1 Welcome + baseline | in progress | Welcome + baseline flow with random target prompts and input pad | `docs/screenshots/m1-baseline.png` (pending) | First-run routes to Welcome. Baseline records real throws via input pad, computes/stores sigma+bias profile (`outshot.profile.v1`), supports undo/resume/retake. Manual screenshot/visual check pending. |
| M2 501 vs CPU | in progress | Playable 501 match screen with score entry | `docs/screenshots/m2-match.png` (pending) | Single-leg 501 (1 leg = 1 match toward 3-match unlock). CPU level picker before start (Beginner 30 / Pub 45 / Experienced 60 / Pro 85 avg, sigma calibrated by simulation). CPU darts revealed per dart (instant with reduced motion). Submit ends every visit (incl. bust/checkout); unthrown darts count as Miss; undo before submit. Match state persisted for resume. Manual screenshot pending. |
| M3 Aim inference + learning | in progress | Inferred-aim learning status and recorded comparisons | `docs/screenshots/m3-learning.png` (pending) | `domain/aimInference.ts`: situation (scoring/setup/finish) -> candidate aims with priors (pro route first dart; T20/T19/T18 when scoring), picked by likelihood of the landed dart under the player model. On match completion, thrown darts (auto-misses skipped) become weighted samples (finish 1.0, setup 0.7, scoring 0.4, x guess confidence; <50% confidence ignored) and sigma/bias is refit with baseline. Home shows a learning card (spread, match darts, double hit rate, recent guess vs actual). Unlock threshold unchanged: baseline + 3 matches. Retaking baseline keeps match learning. |
| M4 Personalized checkouts | in progress | Personalized checkout recommendations vs pro routes | `docs/screenshots/m4-advisor.png` (pending) | `domain/recommend.ts`: hit tables (4000 samples/aim) built from the learned model and cached; personal route = solver's optimal full line; pro route evaluated as a policy with the same tables. Differences under 1 point are shown as 'pro route is also best' (simulation noise). Advisor on the unlocked Cheatsheet screen: score stepper (2-170) + darts-in-hand 1/2/3, route chips with finish %, plain-language explanation. Locked state unchanged. |
| M5 Cheatsheet view | in progress | Separate checkout cheatsheet screen | `docs/screenshots/m5-cheatsheet.png` (pending) | `domain/cheatsheet.ts` builds every 3-dart finish (2-170, bogeys excluded) with personal + pro route and one-visit %, sharing solver memos (~100ms). Stored in `outshot.cheatsheet.v1` with the chosen filter; rebuilt only when the learned model changes noticeably (sigma rounded to 0.5mm, bias to 1mm), so routes stay stable between sessions. Filters: All, Not pro (count), 2-40/41-60/61-100/101-130/131-170; grouped list with sticky chips; rows that differ from pro are green with the pro line underneath. Advisor kept below as 'Look up any score'. Locked state shows baseline/match progress steps. |
| M6 Polish + publish | in progress | Final mobile polish, persistence hardening, deploy-ready build | `docs/screenshots/m6-*.png` (pending) | Storage: key registry + schema doc, safeSet (no crash when full), stricter match validation (corrupt match dropped), Reset all data (Home, with confirm). Back button closes confirm panels (new match / retake / reset) via their own history entry. Font: DM Sans throughout (user: Cormorant too old-school). Outshot top bar only on Home + Welcome. Vite `base: './'` for GitHub Pages sub-path + Capacitor; Capacitor appName -> Outshot. README written. 5 storage tests (51 total). Open: manual phone/desktop visual check + screenshots; Pages deploy workflow (offered, not added). |

## Update log

- 2026-12-08: File restructure (no behavior change). One folder per segment: `src/home`, `src/baseline`, `src/501`, `src/cheatsheet`, each with its view(s), logic and a `tests/` folder. All math in `src/math` (+ `tests/`). Shared code in `src/shared` (components, storage, types). App.vue split into a shell (`src/app/App.vue`) + `useApp.ts` store + one view per screen; screen styles now global in `src/app/app.css` (cheatsheet container renamed `.cheatsheet` to avoid clashing with the menu sheet). `profile.ts` split into `math/accuracy.ts`, `baseline/baseline.ts`, `shared/profile.ts`; `segmentFromInput` moved to `math/board.ts`. New `home/homeStatus.ts` with tests. Build passes, 56 tests pass. Pending: manual visual check.

- 2026-12-08: Vision reset planned and implemented (Phase 0 start). Rewrote TASKS for new Outshot flow. Removed old MVP dartboard visual/counter/assets and replaced App with new homescreen-first M3 shell (Home/Welcome/Baseline/501/Cheatsheet navigation + back handling). Math/sigma domain files retained. Typecheck/build passed. Pending: manual visual verification + screenshot.

- 2026-12-08: Implemented Phase 1 (Welcome + baseline). Added `outshot.profile.v1`/`outshot.settings.v1` storage, baseline domain logic (random target suggestions, segment input mapping, representative-point estimation, sigma/bias fitting), ScoreInputPad component, welcome-first routing, baseline flow with undo/retake/resume, and home status/tiles refresh per UI feedback. Added Vitest tests for profile logic (9 passing). Typecheck/build passing. Pending: manual visual verification + screenshots.

- 2026-12-08: Implemented Phase 2 (501 vs CPU) per user decisions: 1 leg = 1 match; single-leg games; CPU level prompt with averages; per-dart CPU reveal; Submit ends turn with unthrown darts as Miss. Bust/checkout now also wait for Submit so mis-entries can be undone. Recalibrated CPU sigmas so simulated averages match labels. Typecheck + 23 tests passing. Pending: manual visual verification + screenshot.

- 2026-12-08: Implemented Phase 3 (aim inference + learning). New aimInference module + 6 tests (29 total passing). Profile gains matchSamples/learnedMatchIds (validated, capped). Match result shows what was learned. Fixed garbled arrow/dash characters on Home/Cheatsheet. Pending: manual visual verification + screenshot.

- 2026-12-08: Implemented Phase 4 (personalized checkouts). New recommend module + 6 tests (35 total passing); ~70ms per comparison. Advisor UI lives on the Cheatsheet screen until Phase 5 builds the full cheatsheet list. Pending: manual visual verification + screenshot.

- 2026-12-08: Dark Academia design system pass (80% classic / 20% contemporary) per user brief. Centralized tokens in `src/style.css` (brief palette + semantic colors, radius/spacing/motion scales; M3 roles mapped onto them). ~220 hard-coded colors in App.vue/ScoreInputPad.vue replaced by tokens. Cormorant Garamond for titles/card headings/key numbers (Google Fonts, serif fallback); Inter/system sans for UI and all controls. Brass primary buttons, outlined secondary, text tertiary; brass progress on #343B35; Lucide outline icons inlined (`components/AppIcon.vue`, no dependency); brass focus rings, styled inputs and scrollbars. Deviation: brief text-muted #777B72 is 3.6:1 on cards, so it is used for decorative text only and small labels use #8F9389 (4.5:1+). Pending: manual visual check on phone + desktop, screenshots.

- 2026-12-08: Implemented Phase 5 (cheatsheet view). 4 new tests (46 total passing). Pending: manual visual verification + screenshot.

- 2026-12-08: Phase 6 (polish/persistence/deploy readiness) implemented except manual visual verification and screenshots.
