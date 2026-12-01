# Una hoja: the brief

This is the second portfolio, built on the `hoja` branch at `/hoja/`. The
first portfolio, the board at `/`, stays exactly as it is. Read this whole file
before you write a line. It is the contract every workstream builds against.

## 0. In one paragraph

The whole portfolio is **one sheet of paper**. It is ISO A0, 841 × 1189 mm:
exactly one square metre. It is printed on both sides in **three spot inks**,
Arraigo's navy, ultramarine and lime, and folded four times down to A4. The
sheet lies on a **table**, and the owner's **objects** lie around it in perfect
order. They are the same things that were on the old board, remade.

- **Recto (side A):** everything professional, one face per section.
- **Verso (side B):** a single A0 poster, "lo demás".
- **Folded:** the packet is the cover on the front and the one-page CV on the
  back.

Everything is measured in millimetres. Everything moves like paper.

The owner's words: *minimalist, but with my objects and my things; much more
powerful; every detail measured to the millimetre; visually perfect; a physics
that is a bit different and strange; impressive; and nothing from the old
dashboard lost.*

The quality bar is the best printed matter there is, made interactive. Think
of a Swiss railway timetable, an ICAO passport, a Michelin road map, a museum
specimen card and an engineering drawing. It must still be a portfolio a
recruiter can read in thirty seconds.

## 1. The laws

Every workstream obeys all of these. They are what makes thirty-three objects,
thirty-two faces and a fold engine look like one thing.

### L1 · Paper is conserved; ink is not

- **Paper.** Paper never appears, disappears, fades in or scales. Every
  movement of paper is a fold, a flip, or a slide on the table.
- **Ink.** Content changes are ink movements: type is reset, a list re-sets
  itself as a dossier, a number reprints. Ink may move, re-set and fade.
  Paper may only fold.
- **Placement.** Every piece of content has a fixed place on one of the 32
  faces. The crease pattern *is* the sitemap.

### L2 · Millimetres

- **Units.** 1 unit = 1 mm. In the DOM, one millimetre is `MM` = 4 CSS px in
  world space (`src/hoja/tokens.ts`, CSS `--mm`). The camera does all the
  scaling.
- **Type** is specified in points (`pt()`, 1 pt = 0.3528 mm), from the
  `TYPE_PT` scale only.
- **Faces** are 210.25 × 297.25 mm, which is A0 / 4: A4 plus a quarter of a
  millimetre. They use a 12-column grid with a 4.5 mm baseline (`FACE_GRID`).
- **Objects** are either:
  - **`real`**: drawn at the true size of the real thing. A 1 € coin is
    Ø 23.25 mm. A die is 16 mm. A passport is 125 × 88 mm. A Polaroid frame is
    88 × 107 mm.
  - **`card`**: an instrument printed on an ISO card, A6 105 × 148, A7
    74 × 105 or A8 52 × 74 (`objects/kit/Card.tsx`).
- **Dimension drawings.** Every object carries technical dimension lines that
  draw themselves on hover (`objects/kit/Dimensions.tsx`). The measurement is
  part of the design.
- **Scale readout.** The camera shows the live scale ("1 : 3.2") and the
  pointer's position in mm.

### L3 · Three inks on white

| Ink | Value | Use |
| --- | --- | --- |
| Navy | `#172959` | The key: text, hairlines |
| Ultramarine | `#0c4aea` | Action, structure, filled shapes |
| Lime | `#daef37` | The one selected thing, "now", the current state. Never a reading surface. |

- **Paper and table.** Paper is `#ffffff`. The table is `#f5f6f4`.
- **Tints.** Only the tints in `tokens.ts`.
- **Overprint is real.** Where inks overlap they multiply
  (`mix-blend-mode: multiply`). Blue on lime makes `#0a4532`, which is an
  emergent colour, not a choice.
- **Data.** Continuous data and simulations use `RAMP` (pale lime → lime →
  soft blue → ultramarine → navy) or single-ink halftones. No other hues, no
  rainbow maps, no gradients for decoration.
- **Photographs** are printed as navy/ultramarine **duotones** on the sheet
  and the poster. Opened (in a dossier or a Polaroid), a photograph is a
  tipped-in print in full colour.
- **UV light.** The UV switch turns the table to UV. Lime fluoresces, and
  "invisible ink" appears: the six marginal notes are printed in UV ink across
  the recto, and some objects have UV features (`meta.uv`). Everything that
  only shows under UV must also be reachable without it, on the poster.
- **Type.** Barlow Condensed for display and numerals. Barlow for reading.
  JetBrains Mono only for codes, identifiers and measurements, such as face
  codes, coordinates, dimensions and object numbers. Tabular figures
  everywhere.

### L4 · Paper physics

- **Panels and creases.** Panels are rigid and creases are hinges, exactly as
  in rigid origami.
- **Springs.** Every motion is a damped spring (`SPRING` in tokens), never a
  timed easing. A visitor can interrupt any fold mid-flight and it retargets
  without a jump in position or velocity.
- **No interpenetration.** Panels never pass through each other. Layer order
  is physically valid at every frame. Paper has a caliper of 0.1 mm, so the
  folded packet is 1.6 mm thick and you can see it.
- **One light.** It sits top-left, above the table (`LIGHT`). Every face is
  shaded by its normal (Lambert), and shadows fall on the table down and to
  the right (`objects/kit/shadow.ts`).
- **Memory.** Creases rest a few degrees open. A crease that has been folded
  shows wear, and it gets more worn each time.
- **Dog-ears.** You can fold over any face corner to peek at the back. This
  is an exact reflection across the fold line. A dog-ear left in place is a
  bookmark kept for that visitor.
- **Pop-ups.** Some creases carry V-fold pop-up pictograms. They stand up as
  the two panels open, by closed-form pop-up kinematics.

### L5 · Reading is a reprint

- **Opening.** Opening an entry brings its face to the front at A4. The
  face's list then re-sets itself as the dossier: a shared-element morph,
  with the title travelling from its line in the list to the head.
- **Long dossiers** run over a **roller** at the bottom edge instead of a
  scrollbar. Lines wrap onto a cylinder in true perspective.
- **Closing** re-sets the list.
- **URLs.** They are real (`#/B2/siemens`) and the Back button works.

### L6 · Order

- **Knolling.** Objects lie knolled on the table: square to the sheet, on a
  5 mm grid, with 10 mm gaps. They form one ring around the A0 footprint.
  Nothing has a random rotation; the old board's scatter is gone.
- **Drag.** You can pick an object up and use it. When you drop it, it
  settles onto the grid on a spring. "Ordenar" restores the authored order.

### L7 · Bilingual, accessible, fast

- **Languages.** Every visible string is ES and EN (`Bi`, `tx()`). Content
  comes from the fixtures, never copied.
- **Keyboard.** Everything works with the keyboard and has a name.
- **Reduced motion.** `prefers-reduced-motion` turns folds into short
  crossfades of the end state.
- **Performance.** Hold 60 fps at 1440 × 900, DPR 2, on an M1 MacBook Air.
  Simulations pause when off screen or when `active` is false. Nothing logs to
  the console.

## 2. Structure

### The sheet and its faces

Faces are named like a map (`src/hoja/sheet/ids.ts`):

- **Recto:** A–D left to right, 1–4 top to bottom.
- **Verso:** E–H, named as seen from the verso after turning the sheet about
  its vertical axis. The back of A1 is H1.

The fold sequence is A0 → A1 → A2 → A3 → A4, **every fold going under**:

1. Rows 3–4 fold under.
2. Columns C–D fold under.
3. Row 2 folds under.
4. Column B folds under.

So the packet shows **A1 on the front and B1 on the back**, and unfolding
reveals detail in order of importance. The imposition is in
`src/hoja/content/imposition.ts`:

| Unfolded to | Faces in view | What is added |
| --- | --- | --- |
| A4 | A1 | Cover |
| A3 | A1, B1 | The one-page CV |
| A2 | A1, B1, A2, B2 | Now (Siemens → UCL, the Kareema and Fundación Telefónica scholarships) and Work |
| A1 | Rows 1–2 | Studies (C1), Research (D1), Lab bench (C2), Projects (D2) |
| A0 | Rows 1–4 | Competitions (A3), Frulogy (B3), Volunteering (C3), Mobility (D3), Languages (A4), Off the CV (B4), Podcast and Spotify (C4), Contact and colophon (D4) |

The verso, E1–H4, is a single A0 poster (§4, F4).

### What must be on it

All of it. The old dashboard is the source, through
`fixtures/demo-content.json` and `fixtures/site-settings.json`:

- **All 55 entries.** Each one is listed on its face and readable as a
  dossier.
  - **Blocks:** text, image, list, links and divider.
  - **Text** can carry inline links in its props. Read
    `src/lib/rich-text.ts` and `src/components/desk/RichText.tsx`.
  - **Unlisted entries** (`podcast`, `diary`) are reached from their cards.
- **All 29 cards:**
  - hero, now, the ten drawers, the diary spotlight, languages, podcast,
    Spotify and contact;
  - the two scholarship letters;
  - the eleven doodles, which become the pictogram family.
- **The tour.** All 15 stops (`board.tour`), with their labels.
- **The passport.** All 60 stamps with notes and photographs
  (`board.passport`).
- **The photographs and notes.** All 14 Polaroids and all 6 marginal notes.
- **All 33 objects.**

### The tour and the ending

The guided tour stays, because the owner loves it:

1. It starts from the closed packet.
2. Next steps through the 15 stops in `board.tour` order. Each stop folds the
   sheet so that the stop's face is in front, at A4.
3. After the last stop the sheet opens to A0, turns over to the poster, and
   the camera pulls back to the whole table. The objects lie in their ring
   around the open sheet.

That table is the new "dashboard", and the tour ends there. It must feel like
the natural, inevitable last frame: a complete, ordered still life of a
person. The old board ended in clutter; this one ends in a tidy table.

"Plegar en CV" folds the sheet to B1 from anywhere, and printing prints B1 at
1:1 on A4.

## 3. Code layout and ownership

```
index.html                       the page, at the site root since v3 (hoja/index.html only redirects)
src/hoja/main.tsx                router: #/lab/<name> → labs, else the shell
src/hoja/tokens.ts               THE contract (inks, mm, sheet, type, light, springs)
src/hoja/styles/base.css         CSS mirror of the tokens
src/hoja/i18n.ts                 Lang, Bi, tx()
src/hoja/sheet/ids.ts            face ids
src/hoja/content/imposition.ts   which content is on which recto face
src/hoja/faces/types.ts          Face contract (FaceProps, FaceDef)
src/hoja/faces/registry.tsx      FACES: all 32 faces (recto from faces/, verso from poster/)
src/hoja/objects/types.ts        Object contract (ObjectMeta, ObjectProps)
src/hoja/objects/registry.ts     finds objects/<kind>/{meta.ts,index.tsx} by glob
src/hoja/objects/kit/*           shared object helpers: Card, Dimensions, ObjectFrame, shadow
src/hoja/table/types.ts          TableApi: light, paint, snapshot, suggest, events
src/hoja/table/stub.ts           a stub table for labs
src/hoja/labs/*.lab.tsx          one workbench per workstream, at /hoja/#/lab/<name>
docs/hoja/reference/una-hoja/    the vanilla-JS prototype this grows from (read it)
scripts/hoja/shoot.mjs           headless screenshots with the cached Chromium
```

### Rules

- Edit only the paths your workstream owns (§4). Add your own lab file. Never
  edit someone else's files, or the shared contract files listed above: the
  tokens, types, ids, registries, kit, imposition and BRIEF. If the contract
  needs changing, write the change you need in your final report. You may
  *add* new files to the kit only if your workstream owns kit additions
  (§4 says which).
- You may read anything in the repository, including the old board
  (`src/components/desk/**`, `src/lib/world/**`), for behaviour, maths and
  content. Never import from them, except the pure helpers in `src/lib/`:
  `i18n.ts`, `rich-text.ts`, `blocks.ts` and `world/rng.ts`.
- New dependencies need a reason. Pin exact versions. List them in your
  report.

## 4. Workstreams

Each workstream is one agent in its own git worktree, on its own branch made
from `hoja`. Each one ends with:

- `pnpm check` green;
- screenshots that prove the work;
- a report.

| Id | Owns | Delivers |
| --- | --- | --- |
| **F1** Engine and shell | `src/hoja/engine/**`, `src/hoja/shell/**`, `src/hoja/table/**` except `types.ts` and `stub.ts`, `labs/engine.lab.tsx` | The fold engine for the 4 × 4 sheet, the table, the camera, the tour, routing, the HUD, placing objects in the knolling ring, the real `TableApi`, and a phone layout |
| **F2** Faces and reading | `src/hoja/faces/**` (incl. replacing the recto part of `registry.tsx`), `src/hoja/content/**` except `imposition.ts`, `src/hoja/reader/**`, `src/hoja/cv/**`, `src/hoja/pictograms/**`, `labs/faces.lab.tsx` | The content model from the fixtures, all 16 recto faces, the pictogram family, the reader (reprint), the one-page CV and the print stylesheet |
| **F3** Paper physics | `src/hoja/physics/**`, `labs/physics.lab.tsx` | Dog-ear peek and bookmarks, V-fold pop-ups, the reading roller, the crease-wear model, all with proofs as tests |
| **F4** The poster | `src/hoja/poster/**`, `labs/poster.lab.tsx` | The verso: one A0 poster over E1–H4 (map, passport, photographs, notes) |
| **S1** Pattern instruments | `objects/{petri,physarum,chloroplast,dunes,ferrofluid}/**`, `labs/s1.lab.tsx` | Five objects |
| **S2** Field instruments | `objects/{chladni,voronoi,blackhole,lorenz,life}/**`, `labs/s2.lab.tsx` | Five objects |
| **S3** Statistics instruments | `objects/{regression,pcalamp,randomwalk,montyhall,descent,coin}/**`, `labs/s3.lab.tsx` | Six objects |
| **T1** Paper things | `objects/{book,notepad,passport,scholarship,camera}/**`, `labs/t1.lab.tsx` | Five objects |
| **T2** Desk toys | `objects/{die,calculator,hourglass,donotpress,dilemma,curiosity}/**`, `labs/t2.lab.tsx` | Six objects |
| **T3** Light and life | `objects/{telescope,garden,flower,paintgun,uvswitch,arcade}/**`, `labs/t3.lab.tsx` | Six objects |

The 33 object kinds are those of `src/lib/world/kinds.ts`. The old
implementations are in `src/components/desk/world/`, and
`docs/desk-objects.md` explains them.

### Every object

- **Function first.** Keep what made it good: the real maths, the real
  behaviour.
- **Remake the rest** for this world:
  - top-down, orthographic, flat three-ink drawing with 0.25 mm navy
    hairlines;
  - lime only for the "on" state or the selected thing;
  - one shadow style;
  - real size (`scale: 'real'`) or an ISO card (`scale: 'card'`, via
    `kit/Card`).
- **Meta.** Exact `size` in mm, `dims` that are true to the drawing, and a
  bilingual `name` and `caption`.
- **Behaviour.** No loop runs when `active` is false. Canvases are DPR-aware
  from `pxPerMm × devicePixelRatio`, capped. Pointer and keyboard both work.
  Reduced motion is respected.
- **Original.** No recreation of an existing commercial game or its look. The
  arcade must be an original game.
- **The room.** An object talks to the room only through `props.table`:
  light, paint, suggest and events.

## 5. Environment

Use Node 24 from `~/.local/node/node-v24.22.3-darwin-arm64/bin`. The system
`node` is older and pnpm refuses it.

```sh
export PATH="$HOME/.local/node/node-v24.22.3-darwin-arm64/bin:$PATH"
pnpm install
pnpm exec vite --port <your port> --strictPort      # http://localhost:<port>/hoja/#/lab/<name>
node scripts/hoja/shoot.mjs --url 'http://localhost:<port>/hoja/#/lab/<name>' --out <abs path>.png
pnpm check                                          # validate + lint + typecheck + vitest
```

- **Screenshots** go to
  `/Users/alejandrotreny/Proyectos/aleetreny.github.io/_local/shots/<your id>/`.
  This path is absolute and outside git.
- **Ports:** F1 5201, F2 5202, F3 5203, F4 5204, S1 5211, S2 5212, S3 5213,
  T1 5221, T2 5222, T3 5223. Stop your dev server before you finish.

## 6. Git: read this twice

- **Identity.** Commit on your worktree's own branch, as often as is useful,
  always as the owner. Prefix every committing command with these variables:
  `GIT_AUTHOR_NAME="Alejandro Treny Ortega" GIT_AUTHOR_EMAIL="alejandrotreny100@gmail.com" GIT_COMMITTER_NAME="Alejandro Treny Ortega" GIT_COMMITTER_EMAIL="alejandrotreny100@gmail.com"`.
- **Messages.** No co-author or tool trailers in commit messages.
- **Main is off limits.** **Never** check out, merge into, rebase onto or push
  `main`. **Do not push anything.** `AGENTS.md` says finished work goes
  straight to `main`; that rule does **not** apply to this project. The
  `hoja` branch is a separate portfolio, and the orchestrator merges
  workstreams into `hoja` by hand.
- **The report.** Give your branch name, head SHA, the files you created,
  your screenshots, the dependencies you added, any contract changes you
  need, and anything unfinished or uncertain, stated plainly.

## 7. Object style rules (added after the first build)

Thirty-three objects built by six workstreams have to sit in one ring and
look like one family. These rules override any local habit.

1. **Controls are physical.**
   - No generic web buttons on an object.
   - A control is part of the thing: a key, a switch, a knob, a lever, a dial,
     or a printed tab.
   - A printed tab on a card has a 0.25 mm navy outline, no fill, and Barlow
     Condensed 600 at 6 pt in capitals with 0.04 em tracking.
2. **Lime: at most one element per object at any moment.**
   - It marks the selected or active thing ("on", the chosen door, the live
     regime).
   - It is never a button fill at rest.
   - A lit LCD is the one exception, and it then counts as the object's lime.
3. **Readouts:** JetBrains Mono 5.5 pt in `TINT.muted`, tabular, with a thin
   space before units. The live value may be navy.
4. **Card objects** use `kit/Card` for their head and legend. No custom card
   heads.
5. **No visible pixels.**
   - A simulation never shows raster blocks at any zoom.
   - Back its canvas at ≥ pxPerMm × DPR (capped).
   - Upsample fields with bilinear interpolation or draw them as ink
     (contours, halftone dots, stipple).
6. **Shadows:** only `kit/shadow`.
7. **Focus:** a 0.25 mm ultramarine hairline 1 mm outside the control,
   keyboard only (`:focus-visible`).
8. **Text placement.** The table label (ObjectFrame) is the only caption.
   Instructions live in `meta.caption`, not printed loose around the object.
   Text that is part of the object (a legend plate, an engraving) is fine.
9. **Open states** may overflow `meta.size` (a passport spread, a letter). The
   shell raises an object that is being used above its neighbours.
