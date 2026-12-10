# Control Systems Lab

An interactive, step-by-step lab for control systems. Pure HTML, CSS and JavaScript: no build step, no dependencies, no server.

## Tabs
1. **Introduction** – anatomy of a feedback system, a numerical system classifier (linear, time-invariant, causal, memoryless), glossary.
2. **Differential eq. & Laplace** – ODE solver with zero-state/zero-input parts, IVT/FVT, pole explorer, Laplace table.
3. **Open vs closed loop** – plant drift, disturbance, P/PI control, critical gain, quiz.
4. **Block diagrams** – nine algebra rules with before/after diagrams and an equivalence proof.
5. **Block diagram examples** – six worked examples: hand reduction and Mason's formula side by side.
6. **Signal flow graphs** – vocabulary, block-diagram conversion, free-form Mason solver.
7. **SFG examples** – predict paths/loops first, then reveal the solution.
8. **GATE practice** – MCQs, random numerical questions, cheat-sheet.

## Run locally
Open `index.html` in a browser (or `python3 -m http.server`).

## Deploy on GitHub Pages
1. Push this folder to a GitHub repository.
2. Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Your lab appears at `https://<user>.github.io/<repo>/`.

## Tests
`node tests/test.js` runs 137 checks (parser, roots, partial fractions vs RK4, Mason vs an independent nodal solve).

## Add an example
Append an entry to `CL.sfgExamples` or `CL.bdExamples` in `js/models.js`. SFG text format: optional `nodes: a,b,c`, then lines `from -> to : gain`.
