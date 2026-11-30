# Una hoja · QA, Cold Load & Reverso Performance

Exhaustive QA and reverso transition profiling of `/hoja/` on branch `t3/hoja-qa-reverso-performance` (branched from `hoja` at `73696f9`, merged `hoja` at `921406b` via `343f688`).

Tested in Chromium (Playwright, DPR 2 desktop / DPR 3 phone) against the production build (`pnpm build` + `vite preview`) at **1440×900**, **1280×720**, **1920×1080**, and **390×844** (phone), in **Spanish** and **English**, and in **day** and **UV** light.

---

## 1. QA Matrix (route / control → result → fix or open issue)

### Controls, Navigation, Chrome & Input

| Route / Control | Result | Fix or open issue |
| --- | --- | --- |
| Brand link (`.hoja-brand`) | Pass | Returns to `#/` from any face, `#/abierta`, `#/reverso`, or `#/mesa`. |
| CV button & modal (`#/cv`, `C`, `Esc`) | Fixed · Pass | Desktop & phone 2 pages render (`naturalWidth > 0`), PDF download returns HTTP 200 (`70.8 KB`), Print invokes `window.print()`, Close/`Esc` restores originating face (`#/B2`), focus lands on Download on open. Fixed unreadable white-on-white Print & Close (`×`) buttons in UV mode (`21ec7a8`) and cut-off top of CV page 1 on phone/portrait (`88b488b`). |
| Top-right `Mesa` / `Table` & `Ordenar` / `Tidy` | Pass | Opens `#/mesa`; `Ordenar` visible only on `#/mesa` and snaps objects cleanly; `Esc` steps back to `#/reverso` then `#/`. |
| UV light toggle (`.hoja-uv`) | Fixed · Pass | Toggles `[data-light="uv"]`, reveals all 6 UV marginalia notes (`B2`, `C1`, `C3`, `A4`, `D3`, `C4`), hides them in day mode. Fixed UV focus ring color (`--ink-lime`), CV buttons, and Exhibit Previous button contrast (`21ec7a8`). **Open (design):** Phone header (`< 720px`) has no UV toggle (the UV switch object remains usable in the Mesa strip). |
| Language toggle (`ES` / `EN`) | Fixed · Pass | Updates `<html lang>`, `<title>`, all chrome, dock, locator, HUD, CV bar, Galley footer, Exhibit cards, and Reverso poster cleanly. Fixed English-only top engraving on `uvswitch` in Spanish (`bac5cd7`). **Open (content/fixtures):** 5 unlocalized fixture strings remain in Spanish (see Section 5). |
| Bottom dock (`←`, `Siguiente`/`Next`, 16 stop ticks) | Pass | Back disabled at `#/`; all 16 ticks navigate to `#/A1`…`#/D4`; forward tour steps `01 → 16` cleanly; backward steps `16 → 01` cleanly. |
| Tour ending (`#/D4` → `La mesa`) | Pass | Unfolds remaining creases, turns to landscape poster, pulls back to `#/mesa` (`34/34` objects visible, zero overlaps). Back from `#/mesa` returns to `#/D4`. |
| Bottom-left locator (Anverso/Reverso tabs + 16 cells) | Pass | All 16 cells navigate to `#/A1`…`#/D4`; `Reverso` → `#/reverso`; `Anverso` → `#/abierta`. |
| Bottom-right HUD (`format`, `scale`, `face`, `ruler`) | Fixed · Pass | Previously hardcoded `A0` on every face route. Now reports true physical fold state (`A4`, `A3`, `A2`, `A1`, `A0`) via `paintHud` (`3834be9`). |
| Keyboard (`←`, `→`, `Space`, `Esc`, `F`, `C`, `0`) | Pass | All shortcuts verified: `→`/`Space` advance, `←` retreats, `F` flips between `#/reverso` and `#/abierta`, `0` opens `#/mesa`, `C` opens `#/cv`, `Esc` closes modals/galley/exhibit and unwinds `#/mesa → #/reverso → #/`. |
| Mouse wheel / trackpad gesture | Pass | 12-event momentum wheel burst (`12 × 25 px`) advances/retreats **exactly one page**; wheel inside Galley scrolls the galley without turning the sheet. |
| Browser Back / Forward | Pass | Hash history transitions smoothly between visited faces and restores camera/sheet state. |

### All 16 Recto Faces (`#/A1`…`#/D4`) across 1440×900, 1280×720, 1920×1080 (ES/EN, Day/UV)

| Face | Result | Fix or open issue |
| --- | --- | --- |
| `A1` Cover | Fixed · Pass | Symmetric `uvswitch` / `donotpress` companions (preloaded to avoid `<Suspense>` dashed outline flash on arrival, `3834be9`). Fixed Spanish `uvswitch` engraving (`bac5cd7`). |
| `B1` At a glance | Pass | Zero overlaps/overflow. **Open (content/fixtures):** `hero.hint` copy says *"Este tablón..."* (legacy board wording). |
| `C1` Studies | Pass | Zero day-mode overlaps/overflow. **Open (content/fixtures):** Photo caption `"Last day"` untranslated in ES. **Open (design):** UV marginalia pill overlaps photo captions in UV mode. |
| `D1` Research | Pass | Symmetric `descent` / `braess` companions; all 6 bibliography items and glyphs aligned. |
| `A2` Scholarships | Pass | Zero overflow (`h2` 80 pt glyph overhang stays inside `max-height`, visually verified); both SVG logos load cleanly. |
| `B2` Work | Fixed · Pass | Previously overflowed body vertically (`+32 px` world) pushing photo captions onto footer rule, and `Siemens Energy` caption touched `Accenture` dashed line. Tightened `.hf-ruler` height (`26b`), top margin (`1b`), and label spacing (`bac5cd7`, `c998492`): `0 px` overflow and `3.4 px` clearance. **Open (content/fixtures):** Siemens Energy kicker `"PART-TIME"` untranslated in ES. **Open (design):** UV marginalia pill overlaps right photo caption in UV mode. |
| `C2` Laboratory | Fixed · Pass | Previously overflowed body vertically in Spanish (`+21 px` world). Tightened `.hf-specimen-grid li` vertical padding and caption line-height (`bac5cd7`): `0 px` overflow in ES & EN. |
| `D2` Projects | Fixed · Pass | Fixed duplicate trailing arrow (`github.com/aleetreny → ↗` → `github.com/aleetreny ↗`, `bac5cd7`). All 11 rows fit cleanly. |
| `A3` Competitions | Pass | Verified post-merge with `921406b` (`<Honours>` strip: `3 first prizes · 3 second places · 4 finals`, lime win badges): `0 px` body overflow in ES & EN, `22.5 px` photo clearance above footer. **Open (content/fixtures):** Venue `"London"` untranslated in ES. |
| `B3` Entrepreneurship | Pass | Zero overflow; symmetric `calculator` / `hourglass` companions; Frulogy metrics and photos crisp. |
| `C3` Volunteering | Pass | Zero day-mode overflow; 6 ledger rows + 4-photo band aligned. **Open (design):** UV marginalia pill overlaps right photo caption in UV mode. |
| `D3` Mobility | Pass | Arc map, 4 exchange columns, and 4-photo band aligned. **Open (content/fixtures):** Mobility titles `"Youth Exchange"`, `"Traineeship Programme"`, `"Erasmus Programme"` untranslated in ES. **Open (design):** UV marginalia pill overlaps caption in UV mode. |
| `A4` Languages | Pass | ES/FR/EN bars and symmetric `illusion` / `dunes` companions clean. **Open (design):** UV marginalia pill overlaps EN bar label in UV mode. |
| `B4` Off the CV | Pass | 5 hobby cards + 3-photo band + `flower` / `nautilus` companions clean. |
| `C4` Podcast | Pass | Podcast plate + Spotify link + `lorenz` / `epicycles` companions clean. **Open (design):** UV marginalia pill overlaps Spotify link in UV mode. |
| `D4` Contact | Pass | Contact links, colophon, ink swatches, and `blackhole` / `saturn` companions clean. |
| Typography floor (all faces) | Note | **Open (design):** Smallest rendered face text (7.5 pt captions/codes) scales to `~6.6 CSS px` at 1440×900 (`~5.3 CSS px` at 1280×720). |

### Reading Galley (Dossiers)

| Scope | Result | Fix or open issue |
| --- | --- | --- |
| Every dossier on every face (ES + EN, 110 opens) | Pass | `0` findings: every title button opens `.hg-galley` with non-empty title & body, valid links, `0` broken images, `0` face/galley or close-button overlap, localized footer (`Anterior`/`Siguiente`/`Volver a la hoja` vs `Previous`/`Next`/`Back to the sheet`), sibling `←`/`→` navigation, Close button & `Esc`, and native wheel scrolling without page turns. |

### Reverso Poster (`#/reverso`)

| Scope | Result | Fix or open issue |
| --- | --- | --- |
| Poster framing, chrome & surrounding objects | Fixed · Pass | Fixed `pcalamp` sitting partially hidden behind the bottom dock by including `dock` in `framing.ts` and cropping overlapping non-table objects (`3834be9`). **Open (design):** `ferrofluid` sits alone on the bottom-right next to the dock at 1440×900. |
| Poster overlay stability on Galley open/close | Fixed · Pass | Previously `.hoja-poster-overlay` hid (`display: none`) during camera glides whenever opening/closing a stamp/photo galley, flashing cropped faces and blocking rapid clicks. Kept the single poster overlay active across all flat-verso frames (`7f7af2a`). |
| All 162 passport stamp discs (`64` Europe + `98` World) | Fixed · Pass | Fixed `.hp-mark:hover` CSS `scale` conflict that fought `transform: scale(1.35)` and dropped clicks on clustered world stamps (`383ece3`). All 162 open their galley and close cleanly back to `#/reverso` (`0` failures). **Open (design):** Dense World-map clusters (Central Europe, Japan, US Northeast) place 3.5 px dots within 2–3 px of neighbors; all European cities are well separated on the Europe map and all countries are reachable in the 43-row index. |
| All 43 country rows | Pass | All 43 open their galley and close cleanly (`0` failures); zero overflow in 3-column index. |
| All 14 contact-sheet photos | Pass | All 14 render (`broken=0`), open their galley cleanly, and show non-broken full-size images (`0` failures). |
| Cyprus passport stamp image (`stamp-mta1zvot`) | **Open (upstream asset)** | The only console/network error across all suites: `https://br-blue-dawn-ay0e37ed.storage.c-5.us-east-2.aws.neon.tech/portfolio-assets/d245e522-0791-420d-9454-04e3f0e7e34e/9c047974-7cd3-48fb-ae24-3e3b1f0f4439-img_1705832533057.jpeg` returns HTTP 404 (blocked by ORB) and is the single unmapped URL out of 122 Neon URLs in `src/hoja/content/snapshot/images.json`. Outside agent boundaries (`fixtures/` / `content/`). |

### Tabletop Objects (`#/mesa` & Page Companions)

| Scope | Result | Fix or open issue |
| --- | --- | --- |
| All 34 objects on `#/mesa` | Pass | `34/34` visible, zero viewport clipping, zero chrome overlap, zero pairwise overlap. |
| All 34 object close-ups (`#/mesa?o=<kind>`) | Fixed · Pass | Every exhibit card opens with non-empty title & descriptions, zero card/object overlap, zero clipping, localized ES/EN copy. Fixed Exhibit Previous button contrast in UV mode (`21ec7a8`). |
| All 28 page companions (`#/<face>?o=<kind>`) | Fixed · Pass | All 28 open cleanly beside their page with the *"On the other side"* pair-switch button and zero overlap. Companion chunks now preload when visiting their page (`3834be9`). Direct controls (`uvswitch`, `donotpress` on `A1`) remain directly interactive without opening an exhibit. |

### Phone (`390×844`, DPR 3, Touch)

| Scope | Result | Fix or open issue |
| --- | --- | --- |
| Header, footer, 16 pleated leaves & navigation | Pass | Zero horizontal overflow; header and footer controls fit inside 390 px; Next advances `#/ → #/B1`. |
| Phone Dossier Galley (`B2`) | Pass | Opens full-width without horizontal overflow and closes cleanly. |
| Phone CV modal | Fixed · Pass | Previously `.hcv-pages` centered vertically in flex column, clipping the top half of CV page 1 above `scrollTop = 0`. Changed to `justify-content: flex-start` in portrait (`88b488b`). Visually verified page 1 starts at the top. |
| Phone Reverso poster + Zoom/Fit | Fixed · Pass | Previously legacy `grid-template-columns: repeat(4, var(--hoja-face-w))` shifted and clipped ~20% of the poster off the right edge. Removed the legacy grid track rule (`88b488b`). Poster fits 100% width cleanly and `Ampliar`/`Encajar` toggles work. |
| Phone Mesa strip & footer | Fixed · Pass | Previously footer said *"pulsa uno para acercarlo"* and Next navigated to unrendered `?o=`. Updated phone Mesa footer to *"desliza para usarlos"* / *"swipe to use them"* with Next disabled (`88b488b`). |

---

## 2. Cold Load Benchmark (`/hoja/`)

Measured against `pnpm build && pnpm exec vite preview --port 5296`, cache disabled, 1440×900 DPR 2, 3-run median (`_local/qa/load-before.json` vs `_local/qa/load-after4.json`).

### Changes made
1. **Unblocked first paint on Google Fonts** (`hoja/index.html`, `a0f3423`): switched the Google Fonts stylesheet to non-render-blocking `<link rel="preload" as="style">` + `media="print" onload="this.media='all'"` with `<noscript>` fallback.
2. **Deferred hidden CV print assets** (`src/hoja/cv/index.tsx`, `a0f3423`): added `loading="lazy" decoding="async"` to the print-only `<CvPrint>` images (`page-1.webp` 319 KB + `page-2.webp` 338 KB) and switched them to `eager` inside `printCv()`.
3. **Avoided mounting 16 duplicate verso poster face crops at idle** (`src/hoja/shell/Paper.tsx`, `7f7af2a`): idle warm mounts only the 16 recto faces + the single `<PosterSheet>` overlay, cutting post-warm DOM nodes by 44%. Culled faces sit off-viewport (`translate3d(-100000px, 0, 0)`) so lazy face photos are not fetched until a face unfolds into view.

### Before vs After

| Metric | Before | After | Delta |
| --- | ---: | ---: | ---: |
| First Paint / FCP | `500 ms` | **`20 ms`** | **-96%** |
| LCP (`h1`) | `588 ms` | **`104 ms`** | **-82%** |
| First page usable (`A1` visible + interactive) | `594 ms` | **`101 ms`** | **-83%** |
| Arrival animation settled | `1,558 ms` | **`773 ms`** | **-50%** |
| Total transfer bytes | `1,114.3 KB` (31 reqs) | **`485.6 KB`** (32 reqs) | **-56.4%** |
| Image bytes on cold load | `672.2 KB` (7 reqs) | **`14.8 KB`** (6 reqs) | **-97.8%** |
| JS bytes | `296.3 KB` (13 reqs) | `297.8 KB` (13 reqs) | +0.5% |
| CSS bytes | `15.5 KB` (2 reqs) | `15.6 KB` (2 reqs) | +0.6% |
| Font bytes | `129.0 KB` (8 reqs) | `156.1 KB` (10 reqs) | +21% (warmed off-critical-path) |
| DOM nodes (after idle warm) | `6,745` | **`3,780`** | **-44.0%** |
| CLS / Long Tasks | `0.0081` / `0` | `0.0126` / `0` | — |

Largest remaining cold-load requests (all non-blocking or essential): `hoja-*.js` (`206.1 KB` gz), `preload-helper-*.js` (`56.5 KB` gz), `JetBrains Mono` (`30.7 KB`), `entry-storage-*.js` (`18.1 KB`), Barlow / Barlow Condensed WOFF2 subsets (`10–16 KB` each), `hoja-*.css` (`14.1 KB`), cover portrait (`6.0 KB`). Further JS bundle reduction would require splitting `src/hoja/content/snapshot` data out of the main `hoja` entry chunk (safe future win if desired).

---

## 3. Reverso Transition Profiling & Optimization

Profiled with CDP tracing (`devtools.timeline`, `blink.user_timing`, `v8.execute`, `cc`, `gpu`, `skia`) at **1440×900 DPR 2**, at both **1×** and **4× CPU throttle** (`_local/qa/reverso-before.json` vs `_local/qa/reverso-after4.json`, traces in `_local/qa/traces/`).

### Root causes identified in baseline CDP traces
1. **Large SVG coastline plate re-rasterised across 16 rotated verso face crops**: `RasterTask` (`261–312 ms`, 1,584–2,464 tasks) and `GPUTask` (`415–594 ms`) spiked as 16 rotated `.hp-crop` elements repainted the vector coastline SVG every frame during the flip and spin.
2. **Synchronous React re-renders inside rAF (`RunMicrotasks 65–479 ms`, `topSlowRaf 57–299 ms`)**: `DesktopTile` subscribed via `useSyncExternalStore`, forcing synchronous React commits of up to 34 objects inside `Scene.tick` the moment objects changed visibility/activity.
3. **Full-document Blink Layouts during unfold, 90° flip, and post-turn object reveals (`Layout 115–484 ms`)**: `.hoja-paper-face[data-culled]` toggled `content-visibility: hidden` without CSS containment, tearing down and rebuilding ~2,000 layout objects mid-turn; revealing 15–34 table objects at once caused a single post-settle layout spike; `.hoja-poster-overlay` toggled `display: none` (`hidden`).
4. **Full-resolution `ctx.filter = blur()` on the desk shadow canvas** every frame at `1.35×` DPR (`1944×1215`) plus 64 interior panel caliper walls even when all hinges were flat.
5. **700 ms invisible camera settle tail**: during the flip `camera.z` rose to `~150–244 mm`, then took `~700 ms` to decay back to `0.05 mm` after `pitch` and `lean` had already reached `0` (where orthographic `z` has zero visible effect on screen), plus `Spring.step`'s `tolerance * 5` velocity gate forced critically damped springs (`ω = 15–40`) to decay 3–4× deeper than `tolerance`.

### Changes made (`7f7af2a`, `ffe1a0d`)
- **Pre-rasterised motion plate** (`src/hoja/poster/plate.ts`, `src/hoja/poster/poster.css`): renders the worker-built poster coastline SVG once into a `2378×1682` (2 px/mm Retina) PNG bitmap (`--hoja-poster-plate-motion`), retains decoded `Image` refs in memory, uses the bitmap while `[data-moving]` or on `.hp-crop`, and restores the vector SVG at rest.
- **Single poster overlay for all flat-verso frames** (`src/hoja/shell/drawing.ts`, `src/hoja/shell/Paper.tsx`, `src/hoja/shell/shell.css`): whenever all hinges are flat (`< 0.09 rad`) and verso is facing the camera (mid-turn past 90°, camera glides, and rest), culls the 32 individual faces and composites the single `.hoja-poster-overlay` (with Lambert shade, `will-change: transform` while moving, and `visibility: hidden` instead of `display: none` when culled).
- **Downsampled soft shadow pass & outer-border fast path** (`src/hoja/shell/drawing.ts`): renders soft blurred shadows (`farther`/`nearer`) to a reusable `0.35×` offscreen canvas before blitting (~15× fewer blurred pixels), skips empty blur paths, and draws only the 4 outer sheet caliper walls when `flatHinges` is true.
- **CSS containment & warm face layout** (`src/hoja/shell/shell.css`): added `contain: strict` to `.hoja-paper-face`, `contain: layout style` to `.hoja-paper-layer` and `.hoja-object`, and replaced `content-visibility: hidden` on `.hoja-paper-face[data-culled]` with `visibility: hidden` + off-viewport default transform (zero cold-load lazy-image fetches, zero mid-turn face relayouts).
- **Non-blocking object state updates & staggered reveals** (`src/hoja/table/ObjectLayer.tsx`, `src/hoja/shell/scene.ts`): replaced `useSyncExternalStore` in `DesktopTile` with `useState` + `startTransition`; snapped portrait→landscape knolling when coming from a pinned page; deferred offscreen object reveals while `!sheet.settled` and paced reveals to 3 objects/frame once settled; added sheet AABB early-out before 16-face polygon intersection tests.
- **Aligned flip/spin/camera settle** (`src/hoja/engine/sheet.ts`, `src/hoja/engine/camera.ts`, `src/hoja/engine/spring.ts`, `src/hoja/shell/scene.ts`, `src/hoja/tokens.ts`): drove `turn` with `SPRING.spin` in lockstep with `spin`; framed `LANDSCAPE` directly with fixed `margin: 14` on `toPoster`; snapped orthographic `camera.z` once `pitch`/`lean` settle to `0`; scaled `Spring.step` velocity stop threshold by `Math.max(5, natural)`; tuned `rush`/`glide`/`spin` springs for crisp, calm eased motion.

### Before vs After (1440×900, DPR 2)

| Transition | CPU | Duration (Before → After) | p95 frame (Before → After) | Max frame (Before → After) | Frames >20 ms | Frames >50 ms | Slow rAFs (>16 ms) |
| --- | ---: | --- | --- | --- | --- | --- | --- |
| **`abierta → reverso`** | 1× | `1,294 ms` → **`681 ms`** (-47%) | `33.4` → **`16.7 ms`** | `50.0` → **`16.8 ms`** | `5` → **`0`** | `0` → **`0`** | `1` (56.9 ms) → **`0`** |
| **`abierta → reverso`** | 4× | `1,555 ms` → **`794 ms`** (-49%) | `100.1` → **`66.6 ms`** | `133.3` → **`83.3 ms`** | `19` → **`13`** | `8` → **`2`** | `5` (max 46.5 ms) → **`0`** |
| **`B2 → reverso`** (4-fold A4) | 1× | `2,144 ms` → **`1,239 ms`** (-42%) | `16.7` → **`16.7 ms`** | `83.4` → **`33.3 ms`** | `1` → **`1`** | `1` → **`0`** | `1` (79.6 ms) → **`0`** |
| **`B2 → reverso`** (4-fold A4) | 4× | `2,614 ms` → **`1,306 ms`** (-50%) | `83.3` → **`33.3 ms`** | `316.7` → **`66.7 ms`** | `26` → **`6`** | `9` → **`1`** | `6` (max 299.2 ms) → **`0`** |
| **`A1 → reverso`** (4-fold A4) | 1× | `2,126 ms` → **`1,243 ms`** (-42%) | `16.7` → **`16.7 ms`** | `66.7` → **`33.3 ms`** | `2` → **`1`** | `1` → **`0`** | `1` (74.7 ms) → **`0`** |
| **`A1 → reverso`** (4-fold A4) | 4× | `2,577 ms` → **`1,469 ms`** (-43%) | `66.6` → **`33.4 ms`** | `316.7` → **`200.1 ms`** | `29` → **`7`** | `8` → **`1`** | `5` (max 293.5 ms) → **`0`** |
| **`D4 → mesa`** (tour ending) | 1× | `3,360 ms` → **`2,514 ms`** (-25%) | `16.8` → **`16.8 ms`** | `66.7` → **`50.1 ms`** | `1` → **`1`** | `1` → **`1`** | `1` (18.6 ms) → **`0`** |
| **`D4 → mesa`** (tour ending) | 4× | `3,864 ms` → **`2,654 ms`** (-31%) | `50.0` → **`33.4 ms`** | `283.4` → **`200.0 ms`** | `47` → **`15`** | `6` → **`4`** | `2` (max 69.0 ms) → **`0`** |

Note: Direct `#/B2 → #/reverso` starts with all 4 folds closed (`focus('B2')`); when visited during the tour (`B2` at A2 spread, 2 folds closed), `#/B2 → #/reverso` finishes in ~`900 ms`, and from already-open pages (`C2`–`D4` in the tour) it takes the same **`681 ms`** as `#/abierta → #/reverso`.

---

## 4. Commits on `t3/hoja-qa-reverso-performance`

- `21ec7a8` — Fix CV, exhibit button contrast and focus outline under UV light
- `88b488b` — Fix phone CV scroll start, reverso poster width, and mesa footer controls
- `bac5cd7` — Fix B2/C2 face overflow, duplicate D2 link arrow, and Spanish UV switch engraving
- `383ece3` — Fix poster stamp hover scale conflict that dropped clicks on world clusters
- `3834be9` — Report actual sheet format in HUD, crop objects behind dock, and preload page companions
- `a0f3423` — Defer hidden CV print images and unblock first paint on Google Fonts
- `7f7af2a` — Pre-rasterise poster plate for motion, composite single verso overlay, and downsample desk shadow blur
- `ffe1a0d` — Defer object updates during sheet turns and eliminate reverso camera settle tail
- `c998492` — Keep B2 Siemens Energy caption clear of Accenture dashed rule
- `343f688` — Merge branch `hoja` (`921406b`, competition honours strip on A3)

---

## 5. Open Issues for the Owner (Outside Agent Scope)

1. **Broken Cyprus passport stamp image (`stamp-mta1zvot`, `Cyprus`/`Chipre` 2024)**: Neon asset URL `.../9c047974-7cd3-48fb-ae24-3e3b1f0f4439-img_1705832533057.jpeg` returns HTTP 404 (blocked by ORB) and is missing from `src/hoja/content/snapshot/images.json`. Needs re-upload or snapshot refresh.
2. **Unlocalized fixture strings in Spanish**:
   - `B2` Siemens Energy dossier kicker: `"PART-TIME"`
   - `C1` photo caption: `"Last day"`
   - `A3` venue column: `"London"`
   - `D3` mobility titles: `"Youth Exchange"`, `"Traineeship Programme"`, `"Erasmus Programme"`
   - `B1` (`hero.hint`): says *"Este tablón..."* (legacy board wording)
3. **Design choices noted for owner review**:
   - UV marginalia `[data-uv-ink]` pills partially overlap bottom-right photo captions/links on `B2`, `C1`, `C3`, `A4`, `D3`, `C4` (legible via opaque navy pill background).
   - On `#/reverso` at 1440×900, `ferrofluid` sits alone at bottom-right beside the dock.
   - Phone header (`< 720px`) omits a UV toggle (still reachable via the `uvswitch` object in the Mesa strip).
   - Smallest face caption/code type (`7.5 pt`) renders at `~6.6 CSS px` at 1440×900 (`~5.3 CSS px` at 1280×720).
   - Dense World-map clusters (Central Europe, Japan, US Northeast) have 3.5 px dots within 2–3 px; all European cities are clear on the Europe map and every country is accessible via the 43-row index.

---

## 6. Local Evidence (`_local/qa/`, git-excluded)

- Screenshots: `_local/qa/shots/` (all 16 faces at 1440×900, key faces at 1280×720, UV views, CV day & UV, Reverso ES/EN/UV, Exhibit UV, Phone start/B2/dossier/CV/reverso/mesa ES+EN, merged `A3` ES/EN).
- Load & Reverso measurements: `_local/qa/load-before.json`, `_local/qa/load-after4.json`, `_local/qa/reverso-before.json`, `_local/qa/reverso-after4.json`.
- CDP traces & mid-turn frames: `_local/qa/traces/before-*.json`, `_local/qa/traces/after4-*.json`, `_local/qa/traces/after4-midturn-{160ms,300ms,end}.png`.
- Verification scripts: `_local/qa/run-qa.mjs`, `_local/qa/measure-load.mjs`, `_local/qa/profile-reverso.mjs`, `_local/qa/analyze-traces.mjs`.
