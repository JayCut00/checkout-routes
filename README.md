# Outshot

Personalized darts checkout advice, built from the darts you actually throw.

Outshot is a phone-first web app. It learns your accuracy from real throws and recommends checkout routes that fit *your* level, side by side with the standard pro chart, with the chance of finishing for each.

Everything runs in the browser: no account, no backend. Data stays on the device (`localStorage`).

## How it works

1. **Welcome → Baseline.** On first open you throw at 18 suggested targets and enter where each dart landed. That gives a starting accuracy profile (spread and aim offset, in mm on a real-size board).
2. **Play 501 vs CPU.** Single in, double out, single-leg matches against a CPU at Beginner (30 avg), Pub (45), Experienced (60) or Pro (85). Enter each dart on the score pad; **Submit** ends your visit (unthrown darts count as a miss) and **Undo** fixes mis-entries before that.
3. **Learning.** You never say what you aimed at. Outshot infers the likely target from the situation (score left, darts in hand) and the dart that landed, then refits your accuracy after every completed match. Finishing darts count most.
4. **Cheatsheet.** After the baseline plus 3 matches, the Cheatsheet unlocks: your route for every finish from 2 to 170, compared with the pro route, plus a look-up for any score.
5. **Powerscoring.** During a match (and in the look-up), Outshot weighs going for the finish against setting up a better number for your next visit, taking into account whether the opponent can finish. When setting up is better it says so, and still shows the finish route if you're feeling it.

## Tech

- Vue 3 + TypeScript + Vite, static build.
- One folder per app segment (view + its logic), framework-free math in `src/math/`, unit-tested with Vitest. Each folder keeps its tests in a `tests/` subfolder.
- Capacitor config for an Android build (`capacitor.config.ts`, `webDir: dist`).

```
src/
  app/          App.vue (shell: menu sheet, top bar, bottom nav), useApp.ts (shared
                state, navigation, back-button handling), app.css (screen styles)
  home/         HomeView.vue, WelcomeView.vue, homeStatus.ts      + tests/
  baseline/     BaselineView.vue, baseline.ts                     + tests/
  501/          MatchView.vue, game501.ts, cpuOpponent.ts         + tests/
  cheatsheet/   CheatsheetView.vue, cheatsheet.ts                 + tests/
  math/         board, targets, simulate, hitTables, solver, proRoutes,
                accuracy, aimInference, recommend, powerscore     + tests/
  shared/       components/ (ScoreInputPad, AppIcon, MenuSheet), storage/localStore.ts,
                types/, profile.ts                                + tests/
  style.css     design tokens (Dark Academia palette, DM Sans)
```

## Develop

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run typecheck  # vue-tsc
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
```

Test on a phone-width viewport (browser devtools) as well as desktop.

## Data & storage

All keys are versioned. Every loader validates what it reads and falls back to a safe default if data is missing, corrupt or from an older version. Writes never crash the app when storage is full.

| Key | Contents |
|---|---|
| `outshot.profile.v1` | Accuracy model, baseline samples, match learning samples |
| `outshot.settings.v1` | Welcome seen, matches played |
| `outshot.match.v1` | The match in progress (resumes after reload) |
| `outshot.matchHistory.v1` | Last 20 completed matches |
| `outshot.matchCounted.v1` | Match ids already counted |
| `outshot.cheatsheet.v1` | Built cheatsheet + chosen filter |

**Home → Reset all data** removes every key and restarts at the welcome screen.

## Deploy to GitHub Pages

The build uses relative asset paths (`base: './'` in `vite.config.ts`) and hash-based navigation, so `dist/` works from any sub-path, e.g. `https://<user>.github.io/checkout-routes/`.

1. In the repository on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Add a workflow that runs `npm ci && npm run build` and publishes `dist/` with `actions/upload-pages-artifact` and `actions/deploy-pages` (GitHub's "Static HTML" Pages starter workflow, with the build step added and `path: dist`).
3. Push to `main`; the site is published at the URL shown under **Settings → Pages**.

The app loads DM Sans from Google Fonts; offline it falls back to the system sans-serif.
