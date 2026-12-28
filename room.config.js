/*
 * Bedroom 6 — the room being modelled. Edit this file to change the room.
 * All measurements are in feet; ft(feet, inches) converts from feet-inches.
 * See SPEC.md for the sources (floor plan + photos), the coordinate system,
 * the assumptions, and every rule the test suite checks against this file.
 */
(function (root) {
  const ft = (feet, inches = 0) => feet + inches / 12;

  const config = {
    name: 'Bedroom 6',
    units: 'feet',

    // 10'-5" from closet wall to window wall, 11'-1" from door wall to TV wall.
    // The recess is where the door wall steps back beside the bump-out.
    room: {
      width: ft(10, 5), length: ft(11, 1), height: ft(9),
      recess: { from: ft(6, 10), width: ft(3, 7), depth: ft(1) },
    },

    /*
     * Walls. Ids describe the top view (door wall at the top of the screen).
     * Walking in through the door you face the TV wall, with the closet on
     * your RIGHT and the windows on your LEFT.
     *   back  (z = 0)      — door wall: entry door, bump-out, recess
     *   left  (x = 0)      — closet wall
     *   right (x = width)  — window wall, exterior beyond
     *   front (z = length) — the blank wall the TV leans on
     * "from" runs along the wall: from x = 0 on the back/front walls and from
     * z = 0 (the door end) on the left/right walls.
     */
    openings: [
      { id: 'door',     type: 'door',   wall: 'back',  from: ft(0, 5),  width: ft(2, 6), height: ft(6, 8),
        hinge: 'start', swing: 'in' },
      { id: 'closet',   type: 'closet', wall: 'left',  from: ft(6, 5),  width: ft(4),    height: ft(6, 8),
        depth: ft(2), alcoveFrom: ft(5, 5), alcoveWidth: ft(5, 8), door: 'double' },
      { id: 'window-1', type: 'window', wall: 'right', from: ft(2, 6),  width: ft(3), sill: ft(2), height: ft(5) },
      { id: 'window-2', type: 'window', wall: 'right', from: ft(5, 10), width: ft(3), sill: ft(2), height: ft(5) },
    ],

    // Built-in solids. The bump-out is the back of the hall linen closet.
    fixtures: [
      { id: 'bump-out', name: 'Bump-out', x: ft(3, 4), z: 0, w: ft(3, 6), d: ft(1, 4), h: ft(9) },
      { id: 'ledge', name: 'Ledge under the frames', wall: 'right', x: ft(9, 11), z: ft(8, 10), w: ft(0, 6), d: ft(2, 3), h: ft(2) },
    ],

    /*
     * Paint. `today` is what the photos show; `planned` holds the changes.
     * A value is a palette id or any '#rrggbb'. In the viewer, "Today" and
     * "Planned" flip between the two.
     */
    paint: {
      palette: [
        // sampled from the photos against the white trim, so approximate
        { id: 'clay',     name: 'Clay (now)',       hex: '#d2a88c', existing: true },
        { id: 'iron-ore', name: 'Iron Ore SW 7069',    hex: '#434341' },
      ],
      surfaces: [
        { id: 'bump',        name: 'Bump-out front', today: 'clay' },
        { id: 'bump-sides',  name: 'Bump-out sides', today: 'clay' },
        { id: 'door-wall',   name: 'Door wall',      today: 'clay' },
        { id: 'closet-wall', name: 'Closet wall',    today: 'clay' },
        { id: 'window-wall', name: 'Window wall',    today: 'clay' },
        { id: 'tv-wall',     name: 'TV wall',        today: 'clay' },
        { id: 'ceiling',     name: 'Ceiling',        today: 'clay' },
      ],
      planned: { bump: 'iron-ore', 'bump-sides': 'iron-ore' },
      limewash: true,     // cloudy brushwork; false = flat paint
      dryLighter: 0,      // 0..0.3 — limewash cures lighter than its chip
    },

    /*
     * Furniture. Every piece can be switched on and off from the panel
     * (`enabled`), so this list doubles as the catalogue of options.
     *
     *   kind: 'floor' (default) — a box standing on the floor. x/z is the
     *         back-left corner; w along x, d along z, h up. Takes part in the
     *         overlap and clearance rules.
     *   kind: 'wall'  — mounted on `wall` at `from` along it, `y` off the
     *         floor; w along the wall, d out from it, h up.
     *   kind: 'rug'   — lies flat on the floor; other things stand on it.
     *
     *   facing: which way a floor piece looks ('x+', 'x-', 'z+', 'z-').
     *   shape:  how it is drawn; anything unknown falls back to a plain box.
     *
     *   finishes: upholstery choices, one picked by `finish`; `surface` is
     *           'leather', 'velvet' or 'weave'. Overrides `color`.
     *   otherSpot: where the panel puts the piece if its own spot is taken,
     *           and which pieces that one replaces.
     *
     * Positions are the starting layout; pieces can be dragged in the viewer.
     */
    furniture: [
      // --- in the room today, placed and sized from the photos ------------
      { id: 'floor-mirror', name: 'Leaning mirror', enabled: true, shape: 'leaning-mirror', facing: 'z+',
        x: ft(4, 4),  z: ft(1, 4),  w: ft(2, 1), d: ft(0, 8), h: ft(6),     color: '#1d1c1c' },
      { id: 'desk',       name: 'Desk', enabled: true, shape: 'desk', facing: 'x-',
        x: ft(7, 11), z: ft(2, 9),  w: ft(2, 4), d: ft(4, 7), h: ft(2, 5),  color: '#e4e4e6' },
      { id: 'chair',      name: 'Desk chair', enabled: true, shape: 'chair', facing: 'x+',
        x: ft(5, 10), z: ft(4),     w: ft(2),    d: ft(2),    h: ft(3, 4),  color: '#26272b' },
      { id: 'files',      name: 'File cabinet + printer', enabled: true, shape: 'files', facing: 'z+',
        x: ft(7),     z: -ft(1),    w: ft(3),    d: ft(1, 6), h: ft(2, 4),  color: '#1f2023' },
      { id: 'tv',         name: 'TV (65", leaning)', enabled: true, shape: 'leaning-tv', facing: 'z-',
        x: ft(3, 9),  z: ft(10, 5), w: ft(4, 9), d: ft(0, 8), h: ft(2, 9),  color: '#16171a' },
      { id: 'side-table', name: 'Side table + lamp', enabled: true, shape: 'lamp-table', facing: 'x-',
        x: ft(8, 7),  z: ft(9, 8),  w: ft(1, 4), d: ft(1, 4), h: ft(2),     color: '#d9d4c8' },
      { id: 'frame-upper', name: 'Upper frame', enabled: true, kind: 'wall', shape: 'frame',
        wall: 'right', from: ft(9, 1), w: ft(1, 9), d: ft(0, 1), y: ft(5, 3), h: ft(1, 6), color: '#b08a4a' },
      { id: 'frame-lower', name: 'Lower frame', enabled: true, kind: 'wall', shape: 'frame',
        wall: 'right', from: ft(9, 1), w: ft(1, 9), d: ft(0, 1), y: ft(3, 3), h: ft(1, 6), color: '#b08a4a' },

      // --- options, off to start with -------------------------------------
      // Together (minus one of each pair below) these make the bedroom layout.
      { id: 'bed',        name: 'Bed (queen)', enabled: false,
        x: ft(2, 7),  z: ft(4, 5),  w: ft(5),    d: ft(6, 8), h: ft(2),     color: '#7f8cff', facing: 'z-' },
      { id: 'nightstand', name: 'Nightstand', enabled: false,
        x: ft(7, 9),  z: ft(9, 7),  w: ft(1, 8), d: ft(1, 6), h: ft(2),     color: '#c9a26b', shape: 'cabinet', facing: 'x-' },
      { id: 'dresser',    name: 'Dresser', enabled: false,
        x: ft(8, 9),  z: 0,         w: ft(1, 8), d: ft(3, 6), h: ft(2, 10), color: '#a3775b', shape: 'cabinet', facing: 'x-' },
      // Sofa / vanity share the spot under the windows.
      { id: 'sofa',     name: 'Sofa (two-seater)', enabled: false, shape: 'sofa',     facing: 'x-',
        x: ft(7, 9),  z: ft(3, 8), w: ft(2, 8), d: ft(4, 6), h: ft(2, 8),
        finish: 'cognac-leather',
        finishes: [
          { id: 'cognac-leather', name: 'Dark cognac leather', hex: '#634329', surface: 'leather' },
          { id: 'olive-velvet',   name: 'Deep olive velvet',   hex: '#474b29', surface: 'velvet' },
          { id: 'olive-weave',    name: 'Deep olive weave',    hex: '#525634', surface: 'weave' },
        ],
        // on the clay TV wall, looking at the bump-out
        otherSpot: { x: ft(3), z: ft(8, 5), w: ft(4, 6), d: ft(2, 8), facing: 'z-', replaces: ['tv'] } },
      { id: 'vanity',   name: 'Vanity',            enabled: false, shape: 'vanity',   facing: 'x-',
        x: ft(8, 11), z: ft(3, 8), w: ft(1, 6), d: ft(3, 6), h: ft(2, 6),  color: '#d8c3a5' },
      // TV on easel / cabinet share the spot in front of the bump-out.
      { id: 'tv-easel', name: 'TV on easel',       enabled: false, shape: 'easel-tv', facing: 'z+',
        x: ft(3, 4),  z: ft(1, 4), w: ft(3, 6), d: ft(1, 8), h: ft(5),     color: '#b98a5a' },
      { id: 'cabinet',  name: 'Cabinet',           enabled: false, shape: 'cabinet',  facing: 'z+', doors: 2,
        x: ft(3, 4),  z: ft(1, 4), w: ft(3, 6), d: ft(1, 8), h: ft(3),     color: '#7a6a58' },
      { id: 'rug',      name: 'Rug (8\' × 5\')',   enabled: false, kind: 'rug',   shape: 'rug',
        x: ft(1, 6),  z: ft(4, 6), w: ft(8),    d: ft(5),    h: ft(0, 1),  color: '#8c6b73' },
      // Wall mirror / clothes rack share the wall between the door and the closet.
      { id: 'mirror',   name: 'Wall mirror', enabled: false, kind: 'wall',  shape: 'mirror',
        wall: 'left',  from: ft(3, 1),  w: ft(1, 6), d: ft(0, 2),  y: ft(0, 10), h: ft(5),    color: '#cfe3f0' },
      { id: 'rack',     name: 'Clothes rack (wall)', enabled: false, kind: 'wall', shape: 'rack',
        wall: 'left',  from: ft(3, 1),  w: ft(2, 6), d: ft(1),     y: ft(4, 10), h: ft(1),    color: '#b6bcc4' },
      { id: 'board',    name: 'Bulletin board',     enabled: false, kind: 'wall',  shape: 'board',
        wall: 'front', from: ft(0, 5),  w: ft(3),    d: ft(0, 2),  y: ft(3, 6),  h: ft(2),    color: '#b98b5e' },
      { id: 'shelves',  name: 'Floating shelves',   enabled: false, kind: 'wall',  shape: 'shelves', shelves: 3,
        wall: 'front', from: ft(7, 5),  w: ft(3),    d: ft(0, 10), y: ft(3, 4),  h: ft(2),    color: '#c9a26b' },
    ],

    // Outside the window wall. x is measured like "from" on that wall; "out"
    // is the distance beyond the wall's exterior face.
    exterior: {
      side: 'right',
      wallThickness: ft(0, 6),
      pad:   { id: 'pad',   name: 'Concrete pad',  x: -ft(2),    out: 0,        w: ft(13, 4),  d: ft(5, 4) },
      ac:    { id: 'ac',    name: 'AC condenser',  x: ft(1),     out: ft(1),    w: ft(3),      d: ft(3), h: ft(3) },
      drain: { id: 'drain', name: 'Drain',         x: ft(4, 8),  out: ft(2, 8), diameter: ft(0, 6) },
    },
  };

  if (typeof module === 'object' && module.exports) module.exports = config;
  else root.ROOM_CONFIG = config;
})(typeof self !== 'undefined' ? self : this);
