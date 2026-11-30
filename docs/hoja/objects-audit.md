# Una hoja — Tabletop Objects Audit (v2)

This document records the audit of all 33 original objects in `src/hoja/objects/*`
against the owner's revised brief: keep only rigorous, interactive scientific,
mathematical, statistical, natural-history, astronomical, and perceptual-design
instruments (plus site-wide physics/math easter eggs wired into the shell),
remove legacy dashboard utilities and decorative props, and fill the freed
places with new science pieces (target 30–34 objects total; final count: 34).

## Summary

- **Kept:** 24 (3 marked `direct: true` so one-press switches/flips work in place)
- **Reworked:** 1 (`dilemma` upgraded from static one-shot copy to an Iterated Prisoner's Dilemma console)
- **Removed:** 8 (`camera`, `paintgun`, `notepad`, `book`, `scholarship`, `passport`, `curiosity`, `die`)
- **Added:** 9 (`simpson`, `benford`, `illusion`, `galton`, `buffon`, `nautilus`, `saturn`, `epicycles`, `braess`)
- **Final total:** 34 objects

## Audit of the 33 Original Objects

| Kind | Cluster | Footprint (mm) | Decision | Direct | Reason |
| --- | --- | --- | --- | --- | --- |
| `petri` | S1 | 90 × 90 | **Keep** | — | Rigorous 2D Gray–Scott reaction–diffusion PDE with 5 morphogenesis regimes and live inoculation; diameter dimension moved outside dish. |
| `physarum` | S1 | 60 × 60 | **Keep** | — | Authentic Jones-inspired *Physarum polycephalum* agent transport network simulation; diameter dimension moved outside dish. |
| `chloroplast` | S1 | 75 × 25 | **Keep** | — | Real ISO 8037-1 microscope slide demonstrating light-dependent cytoplasmic streaming (*Elodea* cyclosis). |
| `dunes` | S1 | 105 × 74 | **Keep** | — | Werner aeolian sand-dune cellular automaton with 8-way wind rose, lee-shadow obstacle, and raking reset. |
| `ferrofluid` | S1 | 70 × 70 | **Keep** | — | Rosensweig normal-field magnetic instability onset model with characteristic wavelength λ; diameter dimension moved outside pool. |
| `chladni` | S2 | 100 × 100 | **Keep** | — | Real-scale brass plate computing exact cosine eigenmodes (n, m) and nodal sand accumulation when bowed. |
| `voronoi` | S2 | 74 × 105 | **Keep** | — | Interactive Voronoi tessellation with exact Delaunay triangulation dual and Lloyd centroid relaxation. |
| `blackhole` | S2 | 105 × 148 | **Keep** | — | Relativistic Schwarzschild gravitational lens with null geodesic deflection, photon sphere (1.5 rₛ), shadow edge, and UV disc. |
| `lorenz` | S2 | 120 × 120 | **Keep** | — | Lorenz strange attractor integrating two trajectories 10⁻³ apart with live log-divergence chart and Lyapunov exponent λ ≈ 0.906. |
| `life` | S2 | 74 × 105 | **Keep** | — | Conway's Game of Life on a toroidal lattice with classic patterns, single-step inspection, and cell drawing. |
| `regression` | S3 | 105 × 74 | **Keep** | — | Interactive OLS vs. Theil–Sen robust regression showing leverage, Cook's distance, and outlier breakdown point. |
| `pcalamp` | S3 | 105 × 74 | **Keep** | — | 3D point cloud casting a 1D variance shadow onto an axis, snapping to the exact first principal component eigenvector. |
| `randomwalk` | S3 | 105 × 74 | **Keep** | — | Drifted random walk comparing live trajectories against an empirical endpoint distribution as μ and σ vary. |
| `montyhall` | S3 | 105 × 74 | **Keep** | — | Classic probability paradox: manual play, Monte Carlo batch simulator, 95 % Wilson CI, and generalised n-door formula. |
| `descent` | S3 | 148 × 105 | **Keep** | — | Live optimisation race (SGD, Momentum, Adam, AdamW) with 45° rotation test; directly links to owner's research dossier. |
| `coin` | S3 | 102.25 × 52 | **Keep** | — | Biased Ø 23.25 mm coin paired with conjugate Beta(1, 1) Bayesian posterior updating and 95 % credible interval; kept non-direct so its A8 posterior card is readable in exhibit view, diameter dimension moved outside coin. |
| `camera` | T1 | 108 × 118 | **Remove** | — | Explicitly requested by owner; legacy dashboard screenshot utility with no scientific phenomenon. |
| `notepad` | T1 | 138 × 105 | **Remove** | — | Explicitly requested by owner; legacy tear-off doodle pad and receipt spike with no scientific phenomenon. |
| `book` | T1 | 102 × 148 | **Remove** | — | Hardcover with 46 blank leaves and ribbon; decorative paper prop carrying no scientific model or portfolio content. |
| `scholarship` | T1 | 162 × 114 | **Remove** | — | Duplicates the Kareema and Fundación Telefónica scholarship letters already printed on face A2; adds no scientific simulation. |
| `passport` | T1 | 88 × 125 | **Remove** | — | Duplicates the 60 travel stamps already plotted, indexed, and readable on the verso A0 poster; not a scientific instrument. |
| `die` | T2 | 52 × 36 | **Remove** | — | Fair 6-sided portfolio-section randomiser; legacy dashboard navigation gimmick rather than a mathematical paradox or simulation. |
| `calculator` | T2 | 70 × 120 | **Keep** | — | Real algebraic precedence plus honest base-13 arithmetic easter egg (6 × 9 = 42₁₃) wired directly to `App.tsx`'s `→ 42` HUD badge. |
| `hourglass` | T2 | 60 × 120 | **Keep** | `true` | Beverloo granular discharge law (60 s), 34° angle-of-repose cone, and shake-to-reverse-entropy physics glitch; one-press flip works directly on the table; bulb diameter dimensioned outside housing. |
| `donotpress` | T2 | 80 × 80 | **Keep** | `true` | Five-stage escalating physics glitch triggering site-wide zero gravity via `table.emit('custom', 'gravity-off')` in `App.tsx`; works directly on the live page; button diameter dimensioned outside housing. |
| `dilemma` | T2 | 92 × 68 | **Rework** | — | Reworked from static one-shot copy into an Iterated Prisoner's Dilemma console (Axelrod strategies: Tit-for-Tat, Grim Trigger, Pavlov, Random; multi-round history tape; live cumulative payoff matrix). |
| `curiosity` | T2 | 86 × 73.2 | **Remove** | — | Thermal ticket dispenser cycling through 16 static prompts; no mathematical model, simulation, or interactive scientific law. |
| `telescope` | T3 | 160 × 32 | **Keep** | — | Observational astronomy spyglass computing the live sky over Málaga from Hipparcos J2000 coordinates, GMST/LMST, and Saturn's ephemeris. |
| `garden` | T3 | 148 × 105 | **Keep** | — | Six-cell mathematical botany tray combining deterministic L-systems and Vogel golden-angle (137.508°) phyllotaxis with logistic growth. |
| `flower` | T3 | 105 × 148 | **Keep** | — | Pressed herbarium plate (*Cistus chartaceus*, sp. fict.) with Fibonacci petal/stamen geometry (5 + 8 + 34), spring unpressing, and UV nectar guides. |
| `paintgun` | T3 | 146 × 48 | **Remove** | — | Explicitly requested by owner; legacy board graffiti airbrush with no scientific phenomenon. |
| `uvswitch` | T3 | 86 × 86 | **Keep** | `true` | Real 86 × 86 mm 365 nm rocker switch controlling site-wide UV light and invisible ink via `table.setLight`; one-press switch works in place. |
| `arcade` | T3 | 74 × 120 | **Keep** | — | Original Newtonian orbital-mechanics handheld (SONDA-06) with multi-well gravity, predicted trajectory arcs, and fuel collection. |

## Nine New Science Objects Added

| Kind | Cluster | Footprint (mm) | Scale | Science / Phenomenon |
| --- | --- | --- | --- | --- |
| `simpson` | S3 | 105 × 74 | card (A7 landscape) | **Simpson's paradox** — exact OLS within-group slopes stay positive while the pooled aggregate regression flips negative as group confounding shifts. |
| `benford` | S3 | 105 × 74 | card (A7 landscape) | **Benford's law** — leading-digit logarithmic law P(d) = log₁₀(1 + 1/d) across scale-invariant data vs. forged/uniform distributions with live χ² test. |
| `illusion` | T3 | 105 × 74 | card (A7 landscape) | **Café Wall & simultaneous contrast** — real visual-cortex perceptual effects with interactive mortar/mask verification proving exact 0° parallelism and equal luminance. |
| `galton` | S3 | 74 × 105 | card (A7 portrait) | **Galton board (quincunx)** — 10-row Bernoulli(p) peg lattice converging dynamically to the exact Binomial PMF and De Moivre–Laplace Gaussian curve. |
| `buffon` | S3 | 74 × 105 | card (A7 portrait) | **Buffon's needle** — geometric probability experiment estimating π = 2LN/(tC) from random needle drops onto parallel planks with live convergence trace. |
| `nautilus` | T3 | 105 × 148 | card (A6 portrait, UV) | **Chambered *Nautilus* plate** — Haeckel-style marine specimen (sister to `flower`) with exact logarithmic spiral r(θ) = a·e^(bθ), sagittal X-ray cross-section, growth-ratio morphing, and UV nacre striae. |
| `saturn` | S2 | 105 × 148 | card (A6 portrait, UV) | **Saturn's rings & Roche limit** — Keplerian differential rotation ω ∝ r⁻³/², Mimas 2:1 Cassini Division resonance, tiltable viewing plane, and draggable moonlet undergoing tidal shear inside the Roche limit. |
| `epicycles` | S2 | 120 × 120 | real (Ø 120 mm) | **Fourier epicycles** — exact Discrete Fourier Transform decomposing classic or visitor-drawn closed loops into rotating phasor circles with adjustable harmonic count K and Parseval energy readout. |
| `braess` | S3 | 148 × 105 | card (A6 landscape) | **Braess's paradox** — Wardrop selfish traffic equilibrium vs. social optimum where opening a zero-cost shortcut worsens every commuter's latency from 65 min to 80 min. |

## Shell & Lab Dependencies of Removed Objects (Reported, Not Edited Outside Scope)

- `src/hoja/labs/t3.lab.tsx` imports `splatPath` from `../objects/paintgun/splat`. Because `t3.lab.tsx` is outside this workstream's edit boundary, `src/hoja/objects/paintgun/splat.ts` is retained as a legacy module (with `paintgun/meta.ts`, `paintgun/index.tsx`, and `paintgun/splat.test.ts` removed so `paintgun` is no longer registered in `OBJECTS`). Once `t3.lab.tsx` is updated or retired, delete `src/hoja/objects/paintgun/splat.ts`.
- `src/hoja/labs/t1.lab.tsx`, `src/hoja/labs/t2.lab.tsx`, and `src/hoja/labs/t3.lab.tsx` list removed object kinds in their static `ORDER` arrays (they safely skip missing kinds via `OBJECTS.filter`).
- `src/hoja/table/InkMarks.tsx`, `src/hoja/table/services.ts`, and `src/hoja/shell/App.tsx` still provide `table.splat` / `InkMarks` (formerly used only by `paintgun`) and `table.snapshot` (formerly used only by `camera`); both remain harmlessly idle.
- `src/hoja/objects/passport/object-style.css` was imported by 16 objects; moved to `src/hoja/objects/kit/object-style.css` and all object imports updated inside `src/hoja/objects/**`.
