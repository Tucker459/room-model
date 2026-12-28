# Room Model — Bedroom 6

An interactive 3-D model of Bedroom 6 (11'-1" × 10'-5"), built from the house
floor plan and photos and rendered in the browser with
[Three.js](https://threejs.org/). Its main job right now is previewing wall
colour: the **bump-out** beside the door in a near-black limewash
(Sherwin-Williams Iron Ore, SW 7069) against today's clay limewash. It is also
a furniture planner: pieces can be switched on and off and dragged around.

**SPEC.md** defines every rule the model must satisfy and how it is tested.

## Run it

Open `index.html` in a browser. Three.js loads from a CDN, so an internet
connection is needed the first time. If your browser refuses module scripts
on `file://` URLs, serve the folder instead:

```sh
npm run serve      # python3 -m http.server 8000, then open http://localhost:8000
```

## Previewing paint

- **Bump-out** stands you in front of the wall being repainted
- **Today / Planned** flips between the paint in the photos and the plan
- **Daylight / Lamp only** changes the light; dark paint changes a lot with it
- Every surface has its own colour: pick from the list, or **Custom…** for any
  colour. Set *Bump-out sides* back to clay to see only the front painted
- **Limewash texture** switches between cloudy brushwork and flat paint
- **Dries lighter by** shows the colour if the limewash cures paler than its chip

Add colours to the list in `room.config.js` under `paint.palette`. Iron Ore is
the published value; the clay is estimated from photos. A screen is a guide, not
a sample, so test a board on the wall before buying.

## Trying sofa finishes

Under **Sofa**, pick dark cognac leather, deep olive velvet or deep olive weave.
The first pick puts the sofa in the room: under the windows if that spot is
free, otherwise on the TV wall in place of the leaning TV. The **Sofa** view
faces it. Finishes are listed on the sofa in `room.config.js`; add or adjust
them there.

## Controls

- Left-drag: orbit · scroll: zoom · right-drag: pan
- **Reset view**, **Top view**, **Bump-out**, **Sofa**, **From the door**, **Inside**
- **Show labels** toggles the name tags
- Width / Length / Height inputs rebuild the room live; the **Spec check**
  section shows any rule the current layout breaks
- **Furniture** lists every piece; tick to place it, untick to take it away
- **Reset layout** puts the furniture and the paint back to `room.config.js`

Walls facing the camera are hidden (together with their doors, windows,
wall-mounted furniture and labels), so you can always see into the room.

## Moving furniture

Click a piece to pick it up, then drag it. Floor pieces slide over the floor;
wall pieces slide along their own wall and up and down it. With a piece
selected:

| | |
| --- | --- |
| drag | move it |
| **R** / **Rotate 90°** | turn it a quarter turn about its own centre |
| **W** / **Next wall** | send a wall piece round to the next wall |
| arrow keys | nudge an inch (hold **shift** for 6") |
| **X** / **Z** boxes | type an exact position |
| **Esc** / **Deselect** | put it down |

Everything turns. A floor piece turns in plan (its width and depth swap); a
wall piece turns in the plane of its wall, so the bulletin board goes from
landscape to portrait and the mirror can lie on its side.

Moves snap to the inch and stay inside the room. Nothing else is prevented —
drop the bed in the doorway if you like, and the spec check will tell you what
you have blocked.

## Saving layouts

Where everything stands, and the paint, is kept in your browser, so a refresh does not lose it.
In the **Layout** section:

- **Save** — keep the current arrangement under a name
- **Load** / **Delete** — pick a saved name from the list
- **Reset** — back to the layout in `room.config.js`
- **Export** / **Import** — the same thing as a `.json` file you can keep in
  the repo or send to someone

A saved layout holds positions, sizes and wall paint. Furniture names, colours
and shapes always come from `room.config.js` — so old layouts keep working when the
furniture catalogue changes. Importing a file that is not a layout says so and
changes nothing.

Browsers refuse local storage on `file://` pages, so open the model through
`npm run serve` if you want any of this to persist.

## Furniture options

Switched on are the pieces in the photos: desk, chair, leaning mirror, TV, file
cabinet with printer, side table with lamp, and two frames. The rest are
options, off to start with: bed, nightstand, dresser, sofa, vanity, TV on an
easel, cabinet, rug, wall mirror, clothes rack, bulletin board and shelves.

To see it as a bedroom, untick the desk, chair, leaning mirror and TV and tick
the bed, dresser and whatever else you like. Some options share a spot
(**sofa / vanity**, **TV-on-easel / cabinet**); the spec check names any clash.

## Describe the room

Edit `room.config.js`. All measurements are in feet; `ft(11, 1)` is 11'-1".
The coordinate system, the meaning of every field, and the list of
assumptions taken from the plan are in `SPEC.md`.

```js
// ids describe the top view: back = door wall, left = closet, right = windows,
// front = TV wall. Walking in, the closet is on your right.
room:      { width: ft(10, 5), length: ft(11, 1), height: ft(9), recess: {...} },
openings:  [ { type: 'door', wall: 'back', from: ft(0, 5), width: ft(2, 6), ... }, ... ],
fixtures:  [ { id: 'bump-out', x: ft(3, 4), z: 0, w: ft(3, 6), d: ft(1, 4), h: ft(9) }, ... ],
paint:     { palette: [ { id: 'iron-ore', name: 'Iron Ore SW 7069', hex: '#434341' }, ... ],
             planned: { bump: 'iron-ore', 'bump-sides': 'iron-ore' }, ... },
furniture: [
  // kind: 'floor' (default) — x/z is the back-left corner, w along x, d along z
  { id: 'desk', name: 'Desk', enabled: true, x: ft(7, 11), z: ft(2, 9), w: ft(2, 4), d: ft(4, 7), h: ft(2, 5), ... },
  // kind: 'wall' — hangs on `wall` at `from` along it, `y` above the floor
  { id: 'shelves', kind: 'wall', wall: 'front', from: ft(7, 5), w: ft(3), d: ft(0, 10), y: ft(3, 4), h: ft(2), ... },
  // kind: 'rug' — lies flat; other pieces stand on it
  { id: 'rug', kind: 'rug', x: ft(1, 6), z: ft(4, 6), w: ft(8), d: ft(5), h: ft(0, 1), ... },
],
exterior:  { side: 'right', pad: {...}, ac: {...}, drain: {...} },
```

## Tests

```sh
npm install
npx playwright install chromium   # once, for the browser suite
npm test                          # 62 checks: spec rules, geometry, paint, rendering
```

`npm run test:spec` runs the rule checks without a browser. The render suite
starts a local static server, serves Three.js from `node_modules` so it works
offline, and writes screenshots to `test/output/`.

## Layout

| File | What it is |
| --- | --- |
| `index.html` | the viewer (Three.js scene, side panel) |
| `room.config.js` | the room description you edit |
| `src/geometry.js` | wall/opening geometry, clearance rules, `validate()` |
| `src/paint.js` | paint colours, the limewash texture |
| `test/spec.test.js` | rule and geometry tests (Node, no browser) |
| `test/render.test.js` | Playwright tests against the rendered page |
| `test/render-shards.js` | runs them in three parallel parts |
| `SPEC.md` | requirements, assumptions, test plan |
