# AGENTS.md — Outshot

## Project

**Outshot** is a phone-focused web app that recommends personalized dart checkout routes based on the user's own throwing accuracy. It compares a personalized route against the standard pro-chart route and shows the percentage chance for each.

Reference docs:

- `plans/checkout-advisor-plan.md` — original brief
- `plans/checkout-advisor-implementation-plan.md` — implementation plan
- `plans/progress.md` — visual progress log (create/update during development)

## User demands (must follow)

These are explicit user demands. Follow them unless the user explicitly changes them.

- **App name:** Outshot.
- **Design language:** Material Design, **M3 where applicable**. Use Material 3 principles/tokens (color roles, type scale, shape, elevation, clear hierarchy, accessible contrast/focus). Keep the dartboard itself recognizable as a dartboard; apply M3 to the surrounding app UI.
- **Visual-forward development:** every milestone/slice must produce a visible, runnable UI result. Do not do long stretches of invisible-only work.
- **Visual progress tracking:** track progress in a visual way. Maintain `plans/progress.md` with milestone status, notes, and screenshot references. Capture screenshots at milestones in `docs/screenshots/` and reference them from the progress log.
- **Phone-first / Android & iOS focus:** the app is primarily for phone use and must be built for Android/iOS use. Design and implement mobile-first (phone viewport first), with touch-friendly controls, safe-area awareness, and responsive behavior.
- **Back button behavior (phone):** the Android/iOS/browser back action must **not** close the app when there is a previous in-app screen/state to return to. It must navigate back within the app (for example: close a panel/dialog, return to the previous screen/tab/step, or undo an in-app navigation). Only allow exit when already at the app root with no in-app back history.
- **Agent ideas require explicit consent:** any own ideas/suggestions from the agent must be clearly prompted to the user before implementation. The agent must get explicit user consent before implementing its own ideas.

## Product & technical constraints

- **No backend.** All computation runs client-side.
- **Persistence:** `localStorage` only. Use versioned keys (planned: `outshot.profile.v1`, `outshot.settings.v1`), with safe parse/migration/fallback behavior.
- **Core visualization:** SVG dartboard using real dartboard measurements in millimeters.
- **Stack (current):** Vue 3 + Vite + TypeScript static app scaffold. Confirm before making major stack changes.
- **Deploy target:** static build for GitHub Pages.

## Implementation guidance

- Prefer plain TypeScript domain modules for board geometry, simulation, hit tables, and solver logic; keep domain logic framework-free and testable.
- Use Vue for UI state and rendering.
- Expose new logic visually as it is built (debug/readout panels are acceptable during development).
- Validate on both desktop and phone-width viewports. Ensure touch targets are comfortably usable on mobile (>= 48dp).
- Respect `prefers-reduced-motion` for non-essential animation.
- When adding screens/dialogs/navigation, manage browser/app history so the phone back button behaves as required.
- Keep the app usable standing at a dartboard: clear numbers, high contrast, minimal scrolling, large controls.
