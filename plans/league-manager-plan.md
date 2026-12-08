# Plan: Local Darts League Manager

Goal: replace paper score sheets and Excel for a pub/club league: fixtures, results from a phone, live tables and player stats.
Stack: Next.js + Supabase (Postgres, auth, row-level security), deployed on Vercel. Swap in your preferred stack if you like.

## Phase 1 – Scope and data model
- Write down how one real league works: team size, match format (e.g. 6 singles + 3 pairs), points per win.
- Sketch tables: leagues, seasons, teams, players, venues, fixtures, games, legs.

## Phase 2 – Project setup
- Create repo, Next.js app and Supabase project. Deploy an empty page to Vercel so deploys work from day one.

## Phase 3 – Database
- Write migrations for the schema from phase 1. Add seed data: 1 league, 6 teams, 30 players.

## Phase 4 – Login and roles
- Supabase auth (email magic link). Roles: admin, captain, player.
- Row-level security: captains can only edit their own team's results.

## Phase 5 – Admin screens
- Create league, season, teams, venues. Add players to teams. Keep it plain forms.

## Phase 6 – Fixture generator
- Round-robin with the circle method. Home and away legs, a bye when the team count is odd.
- Assign dates (one match night per week). Write unit tests for this function.

## Phase 7 – Public pages
- Fixtures list, results list and league table. No login needed.
- Table logic (points, leg difference, tiebreaks) in one tested function.

## Phase 8 – Result entry (captain, on a phone)
- Pick fixture, choose players per game, enter legs won, 180s and high checkouts.
- Big buttons, works one-handed. Save drafts in case signal drops in the pub.

## Phase 9 – Confirming results
- Away captain confirms or disputes. Only confirmed results count in the table.
- Admin sees disputes and can fix them.

## Phase 10 – Player stats
- Per player: games played/won, 180s, highest checkout. League leaderboards.

## Phase 11 – Rescheduling
- Captain requests a new date, the other captain accepts or rejects. Admin is notified.

## Phase 12 – Polish
- Empty states, loading states, error messages. Test every screen on a phone.

## Phase 13 – Ship it
- README with screenshots, a demo login, and a short write-up of the design choices.
- Offer it to a real local league for one season. Real users make a strong portfolio story.
