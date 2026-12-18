# Una hoja (v3): handoff

Updated: 2026-12-01. Release `portfolio-v3.0.0`. Branch `main`, which is the same commit as `hoja`.

This is the document to read before touching v3. The design contract is in [BRIEF.md](BRIEF.md). It covers inks, millimetres, folds and the face grid. Notes on the objects are in [objects-audit.md](objects-audit.md) and [objects-review.md](objects-review.md), and browser QA notes are in [qa.md](qa.md).

## What it is

The portfolio is one A0 sheet (1 m²). It is printed in three inks (navy `#172959`, ultramarine `#0c4aea`, lime `#daef37`) and folded down to A4.
- **The front** has 16 A4 pages, A1 to D4. They are read in the tour order A1, B1, A2, B2, C1, D1, C2, D2, A3, B3, C3, D3, A4, B4, C4, D4.
- **The back** is one landscape poster, «Lo demás».
- **The objects:** 67 interactive science objects lie on a table around the sheet. Two of them keep each front page company.
  - Layout (`table/layout.ts` `knoll`): around the landscape poster, one shallow row above and one below (objects at most 130 mm deep with caption, rows 1300 mm long) and mirrored columns each side for every taller object, reaching 80 mm past the poster's edges. Each column object goes to the side with less height so far, so the poster stays on the centre line. Around the open front, columns only; a new column opens only when every rail is full. The whole-table view is limited by height, so shallow rows are what buys zoom. The owner does not want either framing to zoom out (scales at 1440×900: table 0.598, open front 0.587). If new objects would force that, propose a different arrangement or dropping the weakest ones.
  - Tried and rejected: moving the dock and the top buttons to the side edges. The table is wider than the screen's free area, so side strips cost more width than the freed height gives back (0.543 to 0.606 against 0.598).
  - The last, short column stands outermost on the left, so the corner under the chapter index stays empty. The corner check in `scene.ts` `frameAround` tests the drawn objects (`positions.contents`), not the bounding box, so that empty corner costs no zoom.

The camera is directed: one wheel gesture or arrow press is one page, and there is no free zoom.

## Where it lives

| Address | What |
|---|---|
| `/` | v3, Una hoja (`index.html` → `src/hoja/main.tsx`) |
| `/v2/` | v2, the Working Board, archived but still working (`v2/index.html` → `src/main.tsx`) |
| `/hoja/` | v3's address before the release. It redirects to `/`, keeping the hash (`hoja/index.html`) |

Routes are hash routes, for example `#/B3`, `#/B3/<dossier-slug>`, `#/reverso`, `#/mesa`, `#/mesa/<object>` and `#/cv`. The language is stored in `localStorage['una-hoja-lang']` (`es` | `en`).

Old versions:
- **v2:** the branch `archive/v2-working-board` and the tag `portfolio-v2.0.1`.
- **v1:** the tag `portfolio-v0.2.0` and the branch `backup/static-terminal-2025`.

## Running it

```sh
export PATH="$HOME/.local/node/node-v24.22.3-darwin-arm64/bin:$PATH"   # owner's machine; any Node 24 works
pnpm install
pnpm hoja          # dev server, opens /
pnpm check         # repo validation + ESLint + tsc + Vitest (508 tests)
pnpm build         # dist/ with /, /v2/ and /hoja/
node scripts/hoja/shoot.mjs --url http://localhost:5173/#/B3 --out /abs/shot.png --wait 3000 [--eval JS --then MS]
```

Pushing `main` deploys through `.github/workflows/deploy-pages.yml`. GitHub Pages must use the **GitHub Actions** source.

## Code map (`src/hoja/`)

| Folder | What it holds |
|---|---|
| `shell/` | `App.tsx` holds the chrome: dock, corners, UV, language, the verso's full view and the reader port. `scene.ts` runs the camera, the sheet and the objects (one rAF loop). `routes.ts` holds the tour and its labels. `companions.ts` says which two objects flank each page. |
| `phone/` | Minimalist flat mobile experience (`(max-width: 720px)` or coarse pointer `max-height: 500px`), styled directly from Arraigo's design language (flat white paper, 1px hairlines, square corners, Barlow Condensed + Barlow + JetBrains Mono for codes only, restrained lime). `tour.ts` defines the 18-stop tour (16 recto faces in the phone reading order `PHONE_FACE_ORDER` + 2 «Lo demás» back screens). `PhoneShell.tsx` handles top chrome (brand, CV, UV, ES/EN), fixed-viewport stage with horizontal page-swipe, and bottom prev / index / next bar. `PhoneIndex.tsx` is the full-screen jump index. `PhoneFaces.tsx` + `PhoneSplitFlap.tsx` hold the minimalist per-page summaries (with portaled full-list drawers for large collections) and cover greetings board. `PhoneVerso.tsx` adapts «Lo demás» into `R1` (`#/reverso`, lede + 6-photo contact sheet) and `R2` (`#/reverso/mapa`, vector world map + full-screen `WorldExplorer`). |
| `engine/` | Paper physics, folds and the camera. |
| `content/` | `imposition.ts` says which content goes on which face. `model.ts` handles labels, fixes and images. `snapshot/*.json` holds the published content. |
| `faces/` | The front pages. `Plates.tsx` has the cover, guide, scholarships, spotlight, record/podcast, languages and envelope/contact pages. `SectionCompositions.tsx` has the section pages (work ruler, studies, research, lab, projects, competitions, volunteering, mobility, Off the CV). `compositions.css` holds their layout and the **arrival animations** at the end of the file. |
| `poster/` | The back. `plateGeometry.ts` has the boxes and projections. `landscape.ts` has the stamps, chapters, the pinned `CALLOUTS` and the texts. `faces.tsx` draws the poster. `WorldExplorer.tsx` is the large world map. `plateArtwork.ts` supplies vector geometry to the poster print generator. |
| `reader/` | The galley: dossiers in a full-height strip on the right. |
| `objects/<kind>/` | One folder per object: `meta.ts` (name, caption, info, size, dims) and `index.tsx`. The registry finds them by glob. |
| `uv/` | The UV night mode (graffiti). Recipes per page in `recipes.ts`, verso marks in `poster.ts`, table tags in `table.ts`. Marks are measured against real DOM elements at runtime (`measure.ts`). |
| `cv/` | The CV view and its PDF. |
| `labs/` | `#/lab/<name>` workbenches for developing objects and faces. |

## Content

The front-page content comes from the production board, frozen in `src/hoja/content/snapshot/` (`entries.json`, `settings.json`, `images.json`). The v2 sources in `content/source/*.mjs` are still the editable source.
- **After editing a source:** run `pnpm content:build`. If a change has to reach v3, update the snapshot too. `scripts/hoja/snapshot-live.mjs` re-copies the snapshot from production.
- **Images:** they are local WebP files in `public/hoja/img/<sha1(url)[:16]>-{s,l}.webp`, listed in `images.json` (`scripts/hoja/images.mjs`). Run `node scripts/hoja/poster-prints.mjs` after refreshing the poster photographs or editing its geography. It regenerates the film thumbnails and the desktop map plates.
- **Language:** the owner writes in casual Spain Spanish; the English must match it. Programme names he only says in English stay in English.

## The owner's standing decisions

- **Interface:** "Una hoja" never appears in the UI; the title is "Alejandro Treny Ortega". The cover masthead says «Carta de presentación».
- **Current status & no "Ahora / Siguiente" blocks:** Alejandro finished at Siemens Energy in September 2026 (`Nov 2025 → Sep 2026`) and is currently doing the MSc in Data Science & Machine Learning at UCL (`Sep 2026 → Sep 2027`). Never add «Ahora» / «Now» or «Siguiente» / «Next» status blocks or badges anywhere in the UI, and never mark Siemens Energy as current.
- **Symmetry everywhere:** two objects matched in size flank each page, and photo bands fill their row.
- **The reader** is a full-height strip on the right that slides in flat. He rejected an accordion and a strip anchored to the page.
- **Arrival animations** run on pages 04–16, never on A1, B1 or A2, because those arrive while the paper is still unfolding.
- **The back** is a compilation of his life, with the travels as the vehicle. It has no lines between places, and the pinned cards are uniform prints with cropped photos.
  - The back has exactly two framings: the whole table (poster plus every object on all four sides) and «Ver solo el póster». Touching the poster anywhere that is not itself a control (a mark, a photo, the film, the index, «Explorar el mapa») does the same as the button, like touching an object brings it close; the loupe, when on, disables that. A bare verso face address (`#/E1`…`#/H4`) reads as `#/reverso`. Never reintroduce a framing of the poster with objects on the sides only.
  - No transitions on the poster's map marks and labels: an opacity fade runs on the compositor and Chrome splits the poster into extra layers while it runs, which made the map frame and world map shimmer on hover. «Ver solo el póster» hides all the chrome and objects in one step; «Salir» or Escape brings them all back. There is no «Mesa» button in the top bar (he found it meaningless); the table is reached through the tour.
  - The world map opens large, with names only on hover.
- **Cover greetings board:** it starts on HOLA and only changes when pressed. It holds every language that fits on its paddles (9 + 11).
- **UV mode:** it should be loud, playful and tied to real content, in his voice. Graffiti never blocks clicks.
- **Agents:** use GPT agents only for non-design work; he prefers Claude for design.

## Rules for agents and contributors

- Read `AGENTS.md`. Every commit is authored **and** committed as `Alejandro Treny Ortega <alejandrotreny100@gmail.com>`, set through the `GIT_AUTHOR_*` and `GIT_COMMITTER_*` environment variables. Never edit git config, and add no co-author trailers.
- `pnpm check` and `pnpm build` must pass. Check changed interactions in a real browser (`scripts/hoja/shoot.mjs`).
- Small, focused commits. Fast-forward `main` once the work is checked.

## Phone

On phones (`(max-width: 720px)` or coarse-pointer landscape with `max-height: 500px`), `App.tsx` swaps the 3D sheet and table for `src/hoja/phone/PhoneShell.tsx` without affecting desktop or tablet layouts.
- **Minimalist Arraigo visual language:** flat white paper (`#ffffff`), 1px structural hairlines (`#dce0e8`), square corners (no rounded cards, thick borders, shadows, or pill clutter), navy `#172959` typography, ultramarine `#0c4aea` actions, and lime `#daef37` restrained to the single active or winning highlight.
- **18-stop fixed-viewport tour:** the 16 recto faces in the phone reading order (`A1, B1, B2, C1, D1, D2, C2, A3, A2, B3, D3, A4, C3, B4, C4, D4`: work, studies, research, projects and lab first, then competitions, scholarships and the company, then mobility and languages, the personal pages last; desktop keeps the unfolding order) followed by two «Lo demás» screens: `R1` (`#/reverso`, lede + 3×2 pinned-photo grid) and `R2` (`#/reverso/mapa`, flat vector world map + full-screen `WorldExplorer`). Every screen fits inside `100dvh` with zero horizontal scrolling anywhere; larger collections (`C2` Lab, `D2` Projects, `A3` Competitions) show 5 curated entries plus a portaled full-list sheet so every dossier stays one tap away.
- **Navigation & shell:** safe-area-aware `100dvh` shell (`viewport-fit=cover`) with flat top bar (`Alejandro Treny Ortega`, `CV`, `UV`, `ES/EN`), horizontal touch swipe reserved strictly for page-to-page navigation, and bottom bar with 2px progress rule, previous/next buttons, and full-screen `PhoneIndex` jump grid.
- **Dossiers & history:** `Galley` (`phone` prop, flat square-corner `[data-phone]` rules in `src/hoja/reader/galley.css`) opens as a full-screen reading sheet with sticky Back/Close bar and 2px reading-progress rule. Opening pushes history so browser back closes the sheet; stepping to sibling dossiers replaces state so one back gesture still returns to the parent page. Deep links (`#/B3`, `#/B3/<slug>`, `#/E1/<stamp>`, `#/cv`) work directly; removed `#/mesa` and `#/reverso/archivo` fall back to `#/reverso`.
- **Removed on phone:** the table («Mesa»), the object ring, horizontal photo strips, filmstrips, year-filter scrollers, and the 60-item archive screen. Only the flat touch-native cover greetings board (`PhoneSplitFlap.tsx`) stays on `A1`.
- **UV night shift:** toggled from the top bar or index sheet, switching to Arraigo dark navy (`#0f1f4a`) with crisp white text, lime `#daef37` actions/highlights, a single short marginalia whisper per face, and matching dark dossier sheets.

## Open items

- Some UV jokes state things about the owner that are not on the pages, for example «(gracias, mamá)», «MAMÁ ×5» and «(yo invito)». They are waiting for his review.
- `content/source` (v2) and the v3 snapshot can drift apart. Bring them back together before reseeding Neon.
