# Plan: Personal Checkout Advisor

Goal: a web app that suggests the checkout route that gives *you* the best chance, based on your own accuracy.
Stack: a single HTML page with plain JavaScript and an SVG dartboard. No backend. Data saved in localStorage.

## Phase 1 – Dartboard model
- Draw the board in SVG using real measurements in mm (bull 6.35, outer bull 16, treble ring 99–107, double ring 162–170).
- Write `pointToSegment(x, y)` that returns the result, e.g. `{ score: 60, label: "T20", isDouble: false }`.
- Click on the board and log the result to check that it's correct.

## Phase 2 – Throw simulation
- Model a throw as aim point + random offset (normal distribution, with spread `sigma` in mm).
- Write `simulateThrow(aim, sigma)` and run it 1,000 times at T20. Draw the hits as dots.
- Add a slider for sigma so you can see the spread grow and shrink.

## Phase 3 – Hit tables
- List every aim target: 20 singles, 20 trebles, 20 doubles, outer bull, bull (62 total).
- For each target, simulate ~5,000 throws and store how often each result came up.
- Cache the tables and only rebuild them when sigma changes.

## Phase 4 – Route solver
- Rules: double out, bust if score goes below 0, lands on 1, or hits 0 without a double.
- Compute `P(score, dartsLeft)` = chance of finishing this visit, using the best aim target each time.
- Work upwards from dartsLeft = 1 and store the results so each score is only computed once.
- Output: best target for each dart plus the overall finish chance.

## Phase 5 – Setup shots
- For scores you can't finish this visit, score each possible leave by its finish chance next visit.
- Show the suggestion, e.g. "Aim T20, hoping to leave 32 (your best double)".

## Phase 6 – Measure your own accuracy
- Practice mode: pick a target, throw a real dart, click where it landed on the screen board.
- After ~30 darts, work out your sigma (and left/right/up/down bias) from the clicks.
- Optional: a separate sigma for doubles, trebles and bull.

## Phase 7 – Main screen
- Enter your remaining score and darts left, and get the best route with its % chance.
- Show the standard pro chart route next to it, with its % chance for you.
- Highlight when the two differ. This is the "why this app exists" moment.

## Phase 8 – Visuals
- Draw the route on the board (numbered arrows from target to target).
- Add a heatmap mode showing where your darts land when aiming at the chosen target.

## Phase 9 – Save, polish and publish
- Save your profile and practice history in localStorage.
- Make the layout work on a phone (you'll use it standing at the board).
- Write a README with screenshots and a short explanation of the maths. Publish on GitHub Pages.
