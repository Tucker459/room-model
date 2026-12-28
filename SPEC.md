# Bedroom 6 — 3-D Room Model: Specification and Test Plan

This document is the single source of truth for what the model in this
repository represents, the rules it must satisfy, and how those rules are
verified. Every rule has an ID. The automated suite (`npm test`) references
the IDs, and the viewer's side panel runs the same `validate()` rules live.

## 1. Purpose

An interactive 3-D model of **Bedroom 6**, used to preview wall colours before
painting, and to check furniture placement and clearances. The first paint
question it answers: what does the bump-out look like in a near-black
limewash (Sherwin-Williams Iron Ore, SW 7069) instead of today's clay?

## 2. Sources

1. A crop of the architectural floor plan: **BEDROOM 6 — 11'-1" × 10'-5"**,
   the entry door, a closet, two windows, a small linen closet whose box
   projects into the bedroom, and a slab outside the window wall that the
   user identifies as the **AC unit and water drainage** area.
2. Five photos of the room as it is. They settle which way round everything
   is, and give the heights, door types and present colours.

| Standing in the doorway | Wall |
| --- | --- |
| the wall you came through | entry door, then the **bump-out** (left of you), then a recess |
| on your right | the closet, a pair of hinged doors |
| on your left | the two windows; the AC pad is outside this wall |
| facing you | blank; the TV leans here |

The plan is drawn mirrored relative to the room as built. Where they
disagree, the photos win.

The room is 11'-1" from the door wall to the TV wall and 10'-5" from the
closet to the windows (scaled from the plan). Anything neither source gives
directly is an **assumption** (section 7) to confirm with a tape measure.

## 3. Units and coordinate system

- All lengths are in **feet** (decimal). `ft(feet, inches)` in
  `room.config.js` converts feet-inches. Display uses feet-inches (`11'-1"`).
- Axes:

| Model | Runs | Walls |
| --- | --- | --- |
| **x** from 0 to `room.width` | closet to windows | `left` x = 0 is the closet wall; `right` x = width is the window wall |
| **z** from 0 to `room.length` | door to TV wall | `back` z = 0 is the door wall; `front` z = length is the TV wall |
| **y** from 0 to `room.height` | up | |

Wall ids describe the **top view**, with the door wall at the top of the
screen. Walking in you face **+z**, which puts x = 0 (the closet) on your
right hand and x = width (the windows) on your left.

- `room.recess` is a stretch of the back wall that sits `depth` further back,
  so the floor carries on to z = −depth there.
- An opening's `from` is measured along its wall from **x = 0**
  (back/front walls) or **z = 0** (left/right walls). `width` continues in the
  same direction.
- A door's `hinge` is `start` (the `from` end) or `end`.
- Solids (fixtures, furniture) are axis-aligned boxes: `x`/`z` is the
  back-left corner on the floor, `w` along x, `d` along z, `h` up.
- Furniture has a `kind`: `floor` (default, stands on the floor), `wall`
  (hangs on `wall` at `from` along it and `y` above the floor; `w` runs along
  the wall, `d` out from it) or `rug` (lies flat). `facing` (`x+`, `x-`, `z+`,
  `z-`) says which way a floor piece looks and `shape` how it is drawn; `w`/`d`
  stay world-axis extents whatever the facing. `enabled: false` parks a piece
  in the catalogue without placing it.
- Exterior items sit beyond one wall (`exterior.side`). `x` is measured like
  `from`; `out` is the distance from that wall's **exterior face**
  (`wallThickness` beyond the interior face).

## 4. Model requirements

| ID | Requirement | Acceptance criteria | Test |
| --- | --- | --- | --- |
| R-00 | The committed `room.config.js` satisfies every rule below. | `validate(config)` returns an empty list. | `spec.test.js` R-00, viewer "Spec check" panel |
| R-01 | Room envelope matches the plan. | width (closet to windows) = 10'-5", length (door to TV wall) = 11'-1" (±1/16"); height ≥ 7'-6"; units are feet. | R-01 |
| R-02 | Every opening is on a real wall, within that wall's length, and below the ceiling. | `from ≥ 0`, `from + width ≤ wall length`, `sill ≥ 0`, `sill + height ≤ room.height`. | R-02 |
| R-03 | Openings on the same wall do not overlap. | Along-wall spans are disjoint. | R-03 |
| R-04 | One entry door, on the back wall near the x = 0 corner, hinged at the low-x side, swinging into the room; its swing is clear. | Exactly one `door`; `wall = back`; `hinge = start`; `swing = in`; leaf 2'-4" to 3'-0" wide, ≥ 6'-6" tall. No fixture or furniture intersects the quarter-disc swept by the leaf. | R-04 (three tests) |
| R-05 | One closet with a pair of hinged doors on the **left** wall, 2 ft deep, with 2 ft of clear floor in front of its opening. | Exactly one `closet`; `wall = left`; `door = double`; `depth = 2'-0"`; opening lies inside its alcove; the alcove is recessed past the wall line (`inwardDepth ≤ 0`); no solid within the 2 ft zone in front of the opening. | R-05 (two tests) |
| R-06 | Two windows side by side on the **right** (exterior) wall; nothing tall blocks them. | Exactly two `window`s, both `wall = right`, sill 2'-0", width ≥ 2', height ≥ 3', separated by ≤ 1'. Within 6" of the wall in front of a window: no fixtures, and furniture no taller than 3'-0" (or the sill, if higher), so a desk may stand there and a bookcase may not. | R-06 (two tests) |
| R-07 | Every solid is inside the room, recess included; the bump-out projects from the **door's wall**, past the opening and clear of the swing, floor to ceiling. | Footprint inside the outline; `bump-out.z = 0`, `x ≥ door.from + door.width`, swing test clear, `h = room.height`. Furniture kinds are `floor`, `wall` or `rug`. | R-07 (two tests) |
| R-08 | Solids do not overlap each other. | Pairwise footprint overlap test (touching is allowed). | R-08 |
| R-09 | The exterior pad, AC unit and drain are outside the **window** wall; the AC unit sits entirely on the pad. | `exterior.side` is the windows' wall; all three footprints have `inwardDepth ≤ -wallThickness`; AC rect inside pad rect; drain inside pad. | R-09 |
| R-10 | The AC condenser keeps service clearance from the house. | `ac.out ≥ 1'-0"`. | R-10 |
| R-11 | The drain is on the pad and not under the AC unit. | Drain footprint inside the pad and disjoint from the AC footprint. | R-11 |
| R-12 | Wall-mounted furniture hangs on a real wall, inside it, under the ceiling, and clears the openings, whatever stands beneath it, and other wall pieces. | `wall` is a real wall; `from ≥ 0`, `from + w ≤ wall length`; `y ≥ 0`, `y + h ≤ room.height`. No overlap with an opening whose vertical span it crosses; no footprint overlap with a floor solid whose height reaches it; likewise between wall pieces. | R-12 (three tests) |
| R-13 | A rug lies flat inside the room; anything may stand on it. | Footprint inside the room outline; `h ≤ 0'-3"`. Rugs are excluded from R-04, R-05, R-06 and R-08. | R-13 (two tests) |
| R-14 | The recess is a valid notch in the back wall. | Positive width and depth, inside the wall's length, not overlapping a back-wall opening. Pieces may stand in it but not through its sides. | R-14 |

Every piece of furniture carries an `enabled` flag and is switched on and off
from the panel, so the list doubles as a catalogue of options. Only switched-on
pieces are built and validated. Two further tests cover the catalogue itself:
each option must keep the layout valid when placed on its own, and a
switched-off piece must be invisible to every rule.

The list has two groups. **What is in the room today** (desk, chair, mirror,
TV, file cabinet, side table, two frames) is on. **Options** (bed, nightstand,
dresser, sofa, vanity, TV on easel, cabinet, rug, wall mirror, rack, board,
shelves) are off. Some options are alternatives for the same spot:
**sofa / vanity** under the windows and **TV-on-easel / cabinet** in front of
the bump-out. Turning on both halves of a pair is a real clash and R-08
reports it.

Positions in `room.config.js` are a **starting layout**, not a constraint:
pieces are dragged around in the viewer (section 5, RN-09 … RN-11). A move
snaps to the inch and is clamped to the room, and nothing else is prevented —
putting a piece somewhere it should not be is exactly what the rules above are
for. `G-05` unit-tests the snap, the clamp, the quarter-turn and `nextWall`.

Every piece turns, and the turn happens in the plane the piece lives in:

| | A quarter turn means |
| --- | --- |
| floor piece | `w` and `d` swap, `facing` steps `z+ → x+ → z- → x-`, the footprint centre stays put |
| rug | the same |
| wall piece | `w` and `h` swap — landscape ↔ portrait — about the panel's centre; `d`, the projection out from the wall, is untouched |

`nextWall(room, piece)` sends a wall piece round `back → front → left → right`,
keeping how far along the wall it sits as a fraction so it lands in a
comparable place on a wall of a different length. Both are clamped afterwards.

### 4.1 Layouts

A **layout** is where every piece stands, plus the room it stands in. It is
what the viewer saves, loads, exports and imports (`layoutOf` / `applyLayout`,
tested by `G-06`).

```json
{ "version": 2,
  "room": { "width": 10.4167, "length": 11.0833, "height": 9 },
  "furniture": [
    { "id": "bed",     "enabled": true, "w": 5, "d": 6.6667, "h": 2, "x": 2.5833, "z": 3.75, "facing": "z-" },
    { "id": "shelves", "enabled": true, "w": 3, "d": 0.8333, "h": 2, "wall": "front", "from": 7.4167, "y": 3.3333 }
  ],
  "paint": { "planned": { "bump": "iron-ore", "bump-sides": "iron-ore" }, "dryLighter": 0, "limewash": true } }
```

| Rule | Why |
| --- | --- |
| A layout stores **positions and sizes only** — never names, colours or shapes. | Those live in `room.config.js`, so a saved layout keeps working when the catalogue is restyled. |
| `applyLayout` **skips** what it cannot trust: unknown ids, values that are not finite numbers, walls and facings that are not real. | Layouts arrive from a file the user picked; a bad one must not corrupt the room. |
| Positions are re-clamped on apply. | A layout saved for a bigger room must not leave pieces outside this one. |
| A piece with `finishes` also saves its `finish`; one that is not offered is ignored. | Same reasoning as the paint. |
| `version: 1` layouts (from before the room was corrected) load without their room dimensions, and pieces they never mention are switched off. The viewer keeps an unsaved one as "Before the rebuild". | Nobody loses an arrangement, and nobody is put back in the wrong room. |
| Any other `version` mismatch **throws** with a readable message. | Silently half-applying an old format is worse than refusing it. |

### 4.2 Paint

`config.paint` lists the paintable **surfaces** (bump-out front, bump-out
sides, door wall with its recess, closet wall, window wall, TV wall, ceiling),
the **palette**, what each surface is `today`, and what is `planned`. A value
is a palette id or any `#rrggbb`. The helpers are in `src/paint.js`.

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| P-01 | The plan is Iron Ore on the bump-out, front and sides, and nothing else. | `#434341` (RGB 67, 67, 65, published LRV 6) on `bump` and `bump-sides`; every other surface is the same in both schemes. |
| P-02 | The limewash texture never misreports the colour. | Averaged in linear light, the texture is within 2/255 of its hex per channel, and it is visibly uneven. |
| P-03 | "Dries lighter" affects new paint only. | It mixes up to 30% chalk into planned colours; colours sampled from the photos (`existing`) are untouched; 0 is exactly the chip. |
| P-04 | Paint is saved with the layout. | It round-trips; unknown surfaces and malformed colours are ignored. |

How to read the colours:

- Iron Ore is the manufacturer's published value. The clay is **estimated from
  the photos**, white-balanced against the trim, so treat it as approximate.
- "Daylight" is close to neutral light at a level where a white wall looks
  white. "Lamp only" is the corner lamp with everything else off.
- The brushwork is procedural. It shows the kind of movement limewash has, not
  the pattern a particular painter or product will leave.
- Limewash generally cures lighter than it looks wet, and very dark colours are
  hard to reach in true lime. That is what the slider is for; the real answer
  is a sample board.

### 4.3 Sofa finishes

The sofa comes in the finishes the user asked for. A finish is a colour and a
`surface`, which sets how it takes the light. As with paint, the texture
averages out to the hex. The hexes are chosen by eye to fit the description,
not taken from a real fabric. Tested by `G-07` and RN-18.

| Finish | Colour | Brief |
| --- | --- | --- |
| Dark cognac leather | `#634329` | saddle or tobacco brown, not orange-tan |
| Deep olive velvet | `#474b29` | green to balance the pink and orange of the clay |
| Deep olive weave | `#525634` | the same green in a textured weave, which reads a little lighter |

The sofa's own spot is under the windows. Picking a finish while that spot is
taken (by the desk, today) stands it on the clay TV wall facing the bump-out
instead, and switches off the leaning TV (`otherSpot`).

Geometry helpers have their own unit tests (G-01 … G-04): wall panel
tiling around openings, wall-frame mapping, feet-inches formatting, and the
rectangle/circle overlap helpers used by the rules above.

## 5. Rendering requirements

| ID | Requirement | Acceptance criteria | Test |
| --- | --- | --- | --- |
| RN-01 | The page loads and builds every modelled element. | No script errors; scene contains 1 door, 2 windows, 1 closet, 2 fixtures (bump-out, ledge), one object per switched-on furniture piece, pad, AC, drain, 4 wall groups; each wall piece is parented to its wall group and sits on the wall line; ≥ 10 labels; header shows `10'-5" × 11'-1"`; spec check reads "All spec rules pass." | `render.test.js` RN-01 |
| RN-02 | The canvas fills its container on HiDPI displays. | With `devicePixelRatio = 2` the canvas's CSS box equals the `#view` box within 1 px and the drawing buffer is 2× that. (Regression for the "view isn't centred" bug.) | RN-02 |
| RN-03 | The room is centred and fully visible on load. | The room's centre projects within ±0.1 of the viewport centre in normalised device coordinates; all eight room corners project inside the viewport. | RN-03 |
| RN-04 | Walls between the camera and the room are hidden with their doors/windows/labels; from above all four walls show; the top view is oriented like the plan. | From the default camera (+x, +z side) `front` and `right` are hidden, `back` and `left` shown. After "Top view" all four are visible, the back wall is at the top of the screen and the right wall on the right. | RN-04 |
| RN-05 | Editing a dimension in the panel rebuilds the model and re-runs the spec check. | Setting width to 9 changes the floor geometry, updates the header, and surfaces R-02/R-07 violations. | RN-05 |
| RN-06 | Labels can be switched on and off. | They start off, so they do not cover the paint. The checkbox toggles visibility of every label sprite. | RN-06 |
| RN-07 | The "Bump-out", "From the door" and "Inside" presets stand inside the room. | No page errors; the ceiling is drawn in each (it is hidden from outside). | RN-07 |
| RN-08 | Furniture options can be placed and removed from the panel. | Unticking a piece removes it from the scene; ticking its slot-mate places that one and the spec check stays green; ticking both turns the spec check orange with an R-08 clash. | RN-08 |
| RN-09 | Floor pieces can be picked up and dragged. | Pressing on a piece selects it (panel shows its name and position) and does **not** orbit the camera. Dragging drops it where the pointer is, snapped to the inch. "Rotate 90°" swaps `w`/`d` about the footprint centre. "Reset layout" restores the committed positions and the spec check goes green. | RN-09 |
| RN-10 | Wall pieces slide along their own wall and cannot leave it. | Arrow keys move the selection an inch a press; pushing past the end of the wall clamps to `wall length − w`. | RN-10 |
| RN-11 | Every piece turns, and wall pieces can change wall. | "Rotate 90°" is enabled for wall pieces too and swaps their `w`/`h` leaving `d` alone; "Next wall" moves a wall piece to another wall, inside it, and the scene rebuilds. "Next wall" is disabled for floor pieces. | RN-11 |
| RN-12 | A layout can be saved, reloaded, exported and imported. | Save stores a named layout; Reset returns to `room.config.js`; Load brings the saved one back; closing and reopening the page restores the working layout; Export downloads the same JSON; Import applies a file and reports a bad one without moving anything; Delete removes the name. | RN-12 |
| RN-13 | Today / Planned flips the bump-out and nothing else. | Planned, a patch of bump-out renders within 22/255 of the chip; Today it is more than twice as bright; the wall beside it does not change. | RN-13 |
| RN-14 | Any surface can be recoloured. | Palette and custom colours apply per surface, limewash can be turned off, the choice survives a reload, and Reset returns to `room.config.js`. | RN-14 |
| RN-15 | Lighting can be switched. | Lamp only is dimmer and warmer than daylight. | RN-15 |
| RN-16 | A layout from the old room is not applied over the new one. | It appears in the list as "Before the rebuild" and still loads. | RN-16 |
| RN-17 | The page draws only when something changes. | The frame count stands still while idle and moves on a click. | RN-17 |
| RN-18 | Picking a sofa finish places the sofa in that finish. | Only the TV makes way, the spec check stays green, and the seat renders green for olive and brown for cognac. | RN-18 |

Wall-mounted pieces are parented to their wall group, so they are hidden and
shown with the wall they hang on (checked in RN-01).

The render suite serves the folder over `http://127.0.0.1` rather than opening
a `file://` URL, because browsers refuse `localStorage` on `file://` and RN-12
needs it. That is also how the page is really used (`npm run serve`). The page
degrades to "nothing is saved" on `file://` rather than erroring.

Screenshots from each run land in `test/output/` (`default.png`,
`hidpi.png`, `top.png`, `options.png`, `inside.png`, `bump-today.png`,
`bump-planned.png`) for visual review.

## 6. What is modelled (current values)

| Element | Where | Size | Notes |
| --- | --- | --- | --- |
| Room | — | 10'-5" × 11'-1" × 9'-0" | ceiling estimated from the photos |
| Door | back wall, x 0'-5" → 2'-11" | 2'-6" × 6'-8" | hinged on the closet side, opens in, shown at 90° |
| Bump-out | back wall, x 3'-4" → 6'-10" | 3'-6" wide, projects 1'-4", floor to ceiling | the back of the hall linen closet |
| Recess | back wall, x 6'-10" → 10'-5" | 1'-0" deep | so the bump-out's window side is 2'-4" deep |
| Closet | left wall, opening z 6'-5" → 10'-5" | 4'-0" × 6'-8", alcove 5'-8" × 2'-0" | two hinged white doors |
| Window 1 / 2 | right wall at 2'-6" and 5'-10" | 3'-0" × 5'-0" each | sill 2'-0"; blinds, sheers and a clay drape |
| Ledge | right wall, z 8'-10" → 11'-1" | 6" deep × 2'-0" high | painted with the window wall |
| Concrete pad | outside the right wall | 13'-4" × 5'-4" | flush with the exterior face |
| AC condenser | on the pad, x = 1'-0", 1'-0" out | 3'-0" cube | |
| Drain | on the pad, x = 4'-8", 2'-8" out | 6" diameter | |
| Furniture | see `room.config.js` | | the first group is what the photos show, the second is the options |

Every furniture position is a **starting position**. Drag anything anywhere.

## 7. Assumptions to confirm on site

| ID | Assumption | Why it matters |
| --- | --- | --- |
| A-01 | Ceiling 9'-0", judged against a 6'-8" door. | How tall the dark column is; paint quantity. |
| A-02 | Bump-out 3'-6" wide, projecting 1'-4", with the recess 1'-0" behind the door wall. | The size of the painted area. |
| A-03 | Today's clay is about `#D2A88C`. | The contrast between old and new paint. |
| A-04 | Door leaf 2'-6" × 6'-8", starting 5" from the closet wall. | Swing clearance. |
| A-05 | Closet opening 4'-0", alcove 5'-8" × 2'-0". | The depth is not visible in either source. |
| A-06 | Windows 3'-0" × 5'-0", sill 2'-0"; ledge 2'-0" high. | What fits underneath. |
| A-07 | Exterior wall 6"; pad 13'-4" × 5'-4"; AC a 3' cube 1' from the wall; drain 6". | Scaled from the plan; the condenser's size is a guess. |
| A-08 | Furniture sizes are read from the photos or are catalogue-typical. | Replace with real sizes once measured. |

## 8. How to run the tests

```sh
npm install                      # three.js (served locally to the tests) + playwright
npx playwright install chromium  # once, for the render suite
npm test                         # spec + render suites (62 checks)
npm run test:spec                # config/geometry rules only, no browser
npm run test:render              # browser suite only
```

The render suite intercepts the CDN requests for Three.js and serves the
copy from `node_modules`, so it runs offline. If Playwright is not installed
the render suite is skipped, not failed. `npm run test:render` splits the suite
across three processes (`SHARD=1/3` and so on) to keep it short. If Playwright's
own browser is missing, `CHROMIUM_PATH` or `/opt/pw-browsers/chromium` is used.

## 9. Manual checks

Do these in a real browser after any visual change:

1. Open `index.html` on a Retina/HiDPI display. The 3-D view must fill the
   area right of the panel with no cropping or offset (RN-02).
2. Orbit all the way round. Walls facing you disappear together with their
   door, windows and labels; you never see a wall from the outside.
3. Top view: door top-left, bump-out top-centre, closet bottom-left, windows
   on the right with the pad beyond.
4. **Bump-out** view: flip **Today** / **Planned**. Only the bump-out changes,
   and its sides follow its front. Compare with the real wall.
5. Change width to 9 in the panel. The spec check turns orange and names
   the elements that no longer fit. Set it back to 10.417 and it turns green.
6. Turn labels on and off; that includes the ones on the walls.
7. In **Furniture**, untick the desk and chair and tick *Sofa*: the spec check
   stays green. Tick *Vanity* too and it turns orange with an R-08 clash.
8. Orbit until the window wall faces you: the windows, the frames on that wall
   and their labels hide with it, and reappear when it comes back.
9. Drag the desk across the room: the camera must not orbit, the outline and
   the **Selected** readout follow it, and the spec check flags what it now
   blocks. Press **R** to turn it, arrow keys to nudge it, then **Reset
   layout** to put everything back.
10. Drag a wall piece: it stays on its wall, sliding along it and up and down
    it, and stops at the wall's ends and the ceiling.
11. Select the bulletin board and press **Rotate 90°**: it goes from landscape
    to portrait without leaving the wall. Press **Next wall** (or **W**) and it
    moves round to the next one.
12. Name a layout and press **Save**, then **Reset**, then **Load**: the layout
    comes back. Reload the page — your last arrangement is still there, and
    **Reset** returns to `room.config.js`. **Export** writes a `.json` file that
    **Import** reads back.

## 10. Out of scope (for now)

- Wall thickness inside the room, the light fixture, sun position by time of day.
- Light bouncing between walls: a dark bump-out will also make the corner around
  it a little dimmer than shown.
- Editing openings from the panel, and rotating anything by a free angle
  (turns are 90° steps; footprints stay axis-aligned).
- Sharing a layout between machines other than by exporting the file.
- The hallway, stairs, bathroom and the rest of the house.
- Real furniture models. Pieces are built from boxes; the shapes are
  schematic, sized to the envelope the rules check.
