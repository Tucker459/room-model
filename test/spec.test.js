/*
 * Spec tests for room.config.js — see SPEC.md for the requirement IDs.
 * Runs with the built-in Node test runner: `npm run test:spec`.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/geometry');
const P = require('../src/paint');
const config = require('../room.config');

const { ft } = G;
const TOL = 1 / 16 / 12; // one sixteenth of an inch, in feet
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= TOL, `${msg}: expected ${G.fmtFt(b)}, got ${G.fmtFt(a)}`);
const clone = (o) => JSON.parse(JSON.stringify(o));
const byId = (id) => config.openings.find(o => o.id === id);
// The optional bedroom arrangement: today's furniture out, the options in.
const BEDROOM = ['bed', 'nightstand', 'dresser', 'sofa', 'tv-easel', 'rug', 'rack', 'board', 'shelves'];
const bedroom = () => {
  const cfg = clone(config);
  for (const f of cfg.furniture) f.enabled = BEDROOM.includes(f.id);
  return cfg;
};
const issuesMatching = (cfg, re) => G.validate(cfg).filter(i => re.test(i));
// positions are snapped to the inch on every move, so compare them at that scale
const sameLen = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : a === b;

// ---------- R-01 room envelope ----------
test('R-01 room is 10\'-5" closet-to-window by 11\'-1" door-to-TV-wall', () => {
  near(config.room.width, ft(10, 5), 'width');
  near(config.room.length, ft(11, 1), 'length');
  assert.ok(config.room.height >= ft(7, 6), 'ceiling height is at least 7\'-6"');
  assert.equal(config.units, 'feet');
});

// ---------- R-02 / R-03 openings ----------
test('R-02 every opening lies inside its wall and below the ceiling', () => {
  for (const o of config.openings) {
    assert.ok(G.WALLS.includes(o.wall), `${o.id} names a real wall`);
    const len = G.wallFrame(config.room, o.wall).length;
    assert.ok(o.from >= 0 && o.from + o.width <= len + G.EPS, `${o.id} fits on the ${o.wall} wall`);
    assert.ok(G.openingSpan(o).top <= config.room.height + G.EPS, `${o.id} is below the ceiling`);
  }
  assert.deepEqual(issuesMatching(config, /R-02/), []);
});

test('R-03 openings on the same wall never overlap', () => {
  assert.deepEqual(issuesMatching(config, /R-03/), []);
  const bad = clone(config);
  bad.openings.find(o => o.id === 'window-2').from = bad.openings.find(o => o.id === 'window-1').from + 1;
  assert.ok(issuesMatching(bad, /R-03/).length > 0, 'overlapping windows are reported');
});

// ---------- R-04 door ----------
test('R-04 exactly one entry door, on the back wall, hinged on the closet side, swinging in', () => {
  const doors = config.openings.filter(o => o.type === 'door');
  assert.equal(doors.length, 1);
  const [door] = doors;
  assert.equal(door.wall, 'back');
  assert.equal(door.hinge, 'start');
  assert.equal(door.swing, 'in');
  assert.ok(door.width >= ft(2, 4) && door.width <= ft(3), 'a 2\'-4" to 3\'-0" leaf');
  assert.ok(door.height >= ft(6, 6), 'at least 6\'-6" tall');
});

test('R-04 the door swing is clear of fixtures and furniture', () => {
  assert.deepEqual(issuesMatching(config, /R-04/), []);
  const bad = clone(config);
  bad.furniture.push({ id: 'blocker', x: ft(1), z: ft(0, 6), w: 1, d: 1, h: 2 });   // in the doorway
  assert.match(issuesMatching(bad, /R-04/).join('\n'), /blocker is inside the swing of door/);
});

test('R-04 door swing geometry is a quarter disc into the room', () => {
  const door = byId('door');
  const swing = G.doorSwing(config.room, door);
  assert.equal(swing.cx, door.from);
  assert.equal(swing.cz, 0);
  assert.equal(swing.r, door.width);
  // a box tucked in the far corner of the bounding square, outside the arc, is fine
  const corner = { x: door.from + door.width - 0.2, z: door.width - 0.2, w: 0.2, d: 0.2 };
  assert.equal(G.doorSwingHits(swing, corner), false);
  // a box against the hinge wall inside the arc is a hit
  assert.equal(G.doorSwingHits(swing, { x: door.from + 0.5, z: 0.5, w: 0.5, d: 0.5 }), true);
});

// ---------- R-05 closet ----------
test('R-05 a double-door closet on the left wall with a 2 ft deep alcove that contains its opening', () => {
  const closets = config.openings.filter(o => o.type === 'closet');
  assert.equal(closets.length, 1);
  const [c] = closets;
  assert.equal(c.wall, 'left', 'on your right as you walk in');
  assert.equal(c.door, 'double');
  near(c.depth, ft(2), 'closet depth');
  const afrom = c.alcoveFrom ?? c.from, aw = c.alcoveWidth ?? c.width;
  assert.ok(c.from >= afrom - G.EPS && c.from + c.width <= afrom + aw + G.EPS, 'opening inside alcove');
  // the alcove is recessed past the wall line, not eating into the room
  const alcove = G.closetAlcove(config.room, c);
  assert.ok(G.inwardDepth(config.room, c.wall, alcove) <= G.EPS, 'alcove is behind the wall line');
  assert.deepEqual(issuesMatching(config, /R-05/), []);
});

test('R-05 nothing stands within 2 ft of the closet opening', () => {
  const c = byId('closet');
  const zone = G.closetClearance(config.room, c);
  const bad = clone(config);
  bad.furniture.push({ id: 'chest', x: zone.x + 0.2, z: zone.z + 0.2, w: 1.5, d: 1.5, h: 2 });
  assert.match(issuesMatching(bad, /R-05/).join('\n'), /chest is within 2'-0" of the closet opening/);
});

// ---------- R-06 windows ----------
test('R-06 two windows on the right (exterior) wall with a low sill', () => {
  const wins = config.openings.filter(o => o.type === 'window');
  assert.equal(wins.length, 2);
  for (const w of wins) {
    assert.equal(w.wall, 'right', 'on your left as you walk in');
    near(w.sill, ft(2), `${w.id} sill`);
    assert.ok(w.width >= ft(2) && w.height >= ft(3), `${w.id} is a usable size`);
  }
  const [a, b] = wins.slice().sort((p, q) => p.from - q.from);
  assert.ok(b.from >= a.from + a.width, 'windows are side by side');
  assert.ok(b.from - (a.from + a.width) <= ft(1), 'with no more than a 1 ft mullion between them');
});

test('R-06 nothing taller than 3 ft stands in front of a window', () => {
  assert.deepEqual(issuesMatching(config, /R-06/), []);
  const zone = G.windowZone(config.room, byId('window-1'));
  const at = { x: zone.x, z: zone.z, w: zone.w, d: zone.d };
  const bad = clone(config);
  bad.furniture.push({ id: 'bookcase', ...at, h: ft(6) });
  assert.match(issuesMatching(bad, /R-06/).join('\n'), /bookcase .* blocks window-1/);
  const ok = clone(config);
  ok.furniture.push({ id: 'bench', ...at, h: ft(2, 5) });
  assert.deepEqual(issuesMatching(ok, /R-06/), [], 'a desk may stand a little above the sill');
});

// ---------- R-07 / R-08 solids ----------
test('R-07 the bump-out projects from the door wall, clear of the swing, floor to ceiling', () => {
  const bump = config.fixtures.find(f => f.id === 'bump-out');
  assert.ok(bump, 'bump-out exists');
  const door = byId('door');
  assert.equal(bump.z, 0, 'against the back wall, the same wall as the door');
  assert.ok(bump.x >= door.from + door.width, 'starts past the door opening');
  assert.equal(G.doorSwingHits(G.doorSwing(config.room, door), G.itemRect(bump)), false, 'clear of the door swing');
  assert.ok(G.rectInside(G.itemRect(bump), G.roomRect(config.room)));
  near(bump.h, config.room.height, 'runs floor to ceiling');
  near(config.room.recess.from, bump.x + bump.w, 'the recess starts where the bump-out ends');
  assert.deepEqual(issuesMatching(config, /R-07/), []);
});

test('R-07 solids outside the room are reported', () => {
  const bad = clone(config);
  bad.furniture.push({ id: 'outside', x: bad.room.width - 1, z: 1, w: 2, d: 1, h: 1 });
  assert.match(issuesMatching(bad, /R-07/).join('\n'), /outside extends outside the room/);
});

test('R-08 fixtures and furniture never overlap each other', () => {
  assert.deepEqual(issuesMatching(config, /R-08/), []);
  const bad = bedroom();
  const bed = bad.furniture.find(f => f.id === 'bed');
  bad.furniture.push({ id: 'lamp', x: bed.x + 1, z: bed.z + 1, w: 1, d: 1, h: 1 });
  assert.match(issuesMatching(bad, /R-08/).join('\n'), /bed overlaps lamp/);
});

// ---------- R-14 recess ----------
test('R-14 the recess is part of the room, and only within its own width', () => {
  const { room } = config, r = room.recess;
  assert.deepEqual(issuesMatching(config, /R-14/), []);
  assert.ok(G.insideRoom(room, { x: r.from, z: -r.depth, w: 2, d: 2 }), 'a cabinet may stand back in it');
  assert.equal(G.insideRoom(room, { x: r.from - 0.5, z: -r.depth, w: 2, d: 2 }), false, 'but not through the bump-out');
  assert.equal(G.insideRoom(room, { x: r.from, z: -r.depth - 0.5, w: 2, d: 2 }), false, 'nor through its back wall');
  assert.deepEqual(G.clampToRoom(room, 2, 1, r.from, -9), { x: r.from, z: -r.depth });
  assert.deepEqual(G.clampToRoom(room, 2, 1, 1, -9), { x: 1, z: 0 }, 'elsewhere the back wall is at z = 0');

  const long = clone(config);
  long.room.recess.width = 9;
  assert.match(issuesMatching(long, /R-14/).join('\n'), /runs past the end/);
  const overDoor = clone(config);
  overDoor.room.recess.from = 1;
  assert.match(issuesMatching(overDoor, /R-14/).join('\n'), /door overlaps the recess/);
});

// ---------- paint ----------
test('P-01 the plan is Iron Ore on the bump-out and nothing else', () => {
  const pt = config.paint, hex = (id, scheme) => P.surfaceColor(pt, id, scheme).hex;
  for (const id of ['bump', 'bump-sides']) {
    assert.equal(hex(id, 'planned'), '#434341', `${id} is SW 7069 Iron Ore`);
    assert.notEqual(hex(id, 'today'), '#434341');
  }
  for (const { id } of pt.surfaces.filter(x => !x.id.startsWith('bump')))
    assert.equal(hex(id, 'planned'), hex(id, 'today'), `${id} does not change`);
  assert.ok(Math.abs(P.lrv('#434341') - 6) < 0.5, 'reflectance agrees with the published LRV of 6');
});

test('P-02 the limewash texture averages out to the colour it represents', () => {
  const field = P.brushField(128);
  for (const hex of ['#434341', '#d2a88c', '#f0f0f0']) {
    const px = P.limewashPixels(hex, field), sum = [0, 0, 0], n = px.length / 4;
    let lo = 255, hi = 0;
    for (let i = 0; i < n; i++) {
      const lin = P.linearOf('#' + [0, 1, 2].map(c => px[i * 4 + c].toString(16).padStart(2, '0')).join(''));
      lin.forEach((v, c) => { sum[c] += v / n; });
      lo = Math.min(lo, px[i * 4]); hi = Math.max(hi, px[i * 4]);
    }
    const mean = P.hexOf(sum);
    for (const i of [1, 3, 5])
      assert.ok(Math.abs(parseInt(mean.slice(i, i + 2), 16) - parseInt(hex.slice(i, i + 2), 16)) <= 2, `${hex} averages to ${mean}`);
    assert.ok(hi - lo > 8, 'and it is visibly cloudy, not flat');
  }
});

test('P-03 "dries lighter" lightens new paint only', () => {
  const pt = clone(config.paint);
  pt.dryLighter = 0.1;
  assert.ok(P.lrv(P.surfaceColor(pt, 'bump', 'planned').hex) > P.lrv('#434341'));
  assert.equal(P.surfaceColor(pt, 'tv-wall', 'planned').hex, '#d2a88c', 'paint already on the wall is left alone');
  assert.equal(P.driedLighter('#434341', 0), '#434341');
  assert.equal(P.driedLighter('#434341', 5), P.driedLighter('#434341', P.MAX_DRY), 'capped');
});

test('P-04 saved paint round-trips and junk is ignored', () => {
  const pt = clone(config.paint);
  pt.planned['tv-wall'] = '#112233'; pt.limewash = false; pt.dryLighter = 0.2;
  const back = clone(config.paint);
  P.applyPaint(back, clone(P.paintOf(pt)));
  assert.deepEqual(P.paintOf(back), P.paintOf(pt));
  const junk = clone(config.paint);
  P.applyPaint(junk, { planned: { bump: 'red;}', nowhere: '#000000' }, dryLighter: 'lots', limewash: 1 });
  P.applyPaint(junk, null);
  assert.deepEqual(junk, config.paint);
});

// ---------- R-12 wall-mounted furniture ----------
test('R-12 every wall-mounted piece fits its wall, clears the openings and what stands below', () => {
  const mounted = config.furniture.filter(f => G.itemKind(f) === 'wall');
  assert.ok(mounted.length >= 6, 'two frames, mirror, bulletin board, clothes rack and shelves are modelled');
  for (const f of mounted) {
    assert.ok(G.WALLS.includes(f.wall), `${f.id} names a real wall`);
    const len = G.wallFrame(config.room, f.wall).length;
    assert.ok(f.from >= 0 && f.from + f.w <= len + G.EPS, `${f.id} fits on the ${f.wall} wall`);
    assert.ok(G.wallItemSpan(f).top <= config.room.height + G.EPS, `${f.id} is below the ceiling`);
  }
  assert.deepEqual(issuesMatching(config, /R-12/), []);
  assert.deepEqual(issuesMatching(bedroom(), /R-12/), []);
});

test('R-12 a wall piece over a window, over a tall item, or above the ceiling is reported', () => {
  const w = byId('window-1');
  const overWindow = clone(config);
  overWindow.furniture.push({ id: 'blind-spot', kind: 'wall', wall: w.wall, from: w.from,
    w: 2, d: 0.2, y: w.sill + 0.5, h: 1 });
  assert.match(issuesMatching(overWindow, /R-12/).join('\n'), /blind-spot covers window-1/);

  // a shelf hung at knee height where a floor piece already stands
  const sofa = config.furniture.find(f => f.id === 'sofa');
  const sofaWall = sofa.x + sofa.w >= config.room.width - G.EPS ? 'right' : 'left';
  const fr = G.wallFrame(config.room, sofaWall);
  const along = (sofa.z - fr.origin[1]) * fr.u[1] + (sofa.x - fr.origin[0]) * fr.u[0];
  const intoFurniture = bedroom();
  intoFurniture.furniture.push({ id: 'low-shelf', kind: 'wall', wall: sofaWall,
    from: along + 0.5, w: 1, d: 0.5, y: 0.5, h: 1 });
  assert.match(issuesMatching(intoFurniture, /R-12/).join('\n'), /low-shelf runs into sofa/);

  const tooHigh = clone(config);
  Object.assign(tooHigh.furniture.find(f => f.id === 'mirror'), { enabled: true, y: config.room.height - 1 });
  assert.match(issuesMatching(tooHigh, /R-12/).join('\n'), /above the ceiling/);
});

test('R-12 wall pieces do not take part in the floor rules', () => {
  // somewhere in the layout a wall piece hangs over a floor piece — that is
  // the whole point of mounting things on walls, and no rule may complain
  const cfg = bedroom(), pairs = [];
  for (const w of G.furnitureOfKind(cfg, 'wall')) {
    const rect = G.wallItemRect(config.room, w);
    for (const f of G.furnitureOfKind(cfg, 'floor')) {
      if (G.rectsOverlap(rect, G.itemRect(f))) pairs.push([w, f]);
    }
  }
  assert.ok(pairs.length > 0, 'at least one wall piece hangs over a floor piece in plan');
  for (const [w, f] of pairs) {
    assert.ok(G.wallItemSpan(w).bottom >= f.h, `${w.id} clears ${f.id} (${G.fmtFt(w.y)} above a ${G.fmtFt(f.h)} piece)`);
  }
  assert.deepEqual(issuesMatching(cfg, /R-08|R-12/), [], 'so neither rule fires');
});

// ---------- R-13 rugs ----------
test('R-13 the rug lies flat inside the room and nothing collides with it', () => {
  const cfg = bedroom(), rugs = G.furnitureOfKind(cfg, 'rug');
  assert.equal(rugs.length, 1);
  const [rug] = rugs;
  assert.ok(G.rectInside(G.itemRect(rug), G.roomRect(config.room)), 'inside the room');
  assert.ok(rug.h <= G.RUG_MAX_THICKNESS, 'flat enough to walk over');
  assert.equal(G.rectsOverlap(G.itemRect(rug), G.itemRect(config.furniture.find(f => f.id === 'bed'))), true,
    'the bed stands on it');
  assert.deepEqual(issuesMatching(cfg, /R-13|R-08/), [], 'which is not an overlap');
});

test('R-13 a rug that is too thick or hangs outside the room is reported', () => {
  const thick = bedroom();
  thick.furniture.find(f => f.id === 'rug').h = 1;
  assert.match(issuesMatching(thick, /R-13/).join('\n'), /must lie flat/);
  const outside = bedroom();
  outside.furniture.find(f => f.id === 'rug').x = config.room.width - 1;
  assert.match(issuesMatching(outside, /R-13/).join('\n'), /extends outside the room/);
});

// ---------- furniture options ----------
test('the furniture catalogue offers every requested option and each one places cleanly', () => {
  const want = ['vanity', 'mirror', 'tv-easel', 'board', 'shelves', 'rack', 'cabinet', 'sofa', 'rug'];
  for (const id of want) assert.ok(config.furniture.some(f => f.id === id), `${id} is on offer`);
  // Two patches of floor, two options each: only one of a pair fits at a time.
  const SLOTS = [['sofa', 'vanity'], ['tv-easel', 'cabinet']];
  for (const base of [config, bedroom()]) assert.deepEqual(G.validate(base), [], 'both arrangements are valid');
  for (const id of want) {
    const cfg = clone(config);                 // each option on its own in the empty room
    for (const f of cfg.furniture) f.enabled = f.id === id;
    assert.deepEqual(G.validate(cfg), [], `${id} is valid where it starts`);
  }
  // and the pairs really are alternatives, not extras
  for (const [a, b] of SLOTS) {
    const cfg = clone(config);
    for (const f of cfg.furniture) f.enabled = f.id === a || f.id === b;
    assert.match(G.validate(cfg).join('\n'), new RegExp(`R-08.*(${a}|${b})`),
      `${a} and ${b} share a slot, so both at once is a clash`);
  }
});

test('switched-off furniture is ignored by every rule', () => {
  const cfg = clone(config);
  cfg.furniture.push({ id: 'wardrobe', enabled: false, x: 0, z: 0, w: 4, d: 4, h: 7 });
  assert.deepEqual(G.validate(cfg), [], 'a disabled piece in the doorway changes nothing');
  cfg.furniture.find(f => f.id === 'wardrobe').enabled = true;
  assert.ok(G.validate(cfg).length > 0, 'switching it on breaks the door swing');
});

// ---------- R-09 .. R-11 exterior ----------
test('R-09 the exterior pad, AC unit and drain are outside the window wall, AC fully on the pad', () => {
  const ex = config.exterior;
  assert.equal(ex.side, config.openings.find(o => o.type === 'window').wall,
    'the pad sits outside the wall the windows are in');
  const pad = G.exteriorRect(config.room, ex, ex.pad);
  const ac = G.exteriorRect(config.room, ex, ex.ac);
  const drain = G.drainRect(config.room, ex, ex.drain);
  for (const [n, r] of [['pad', pad], ['ac', ac], ['drain', drain]])
    assert.ok(G.inwardDepth(config.room, ex.side, r) <= -ex.wallThickness + G.EPS,
      `${n} is beyond the exterior wall face`);
  assert.ok(G.rectInside(ac, pad), 'AC unit on the pad');
  assert.ok(G.rectInside(drain, pad), 'drain on the pad');
  assert.deepEqual(issuesMatching(config, /R-09/), []);
});

test('R-10 the AC unit keeps at least 1 ft from the house wall', () => {
  assert.ok(config.exterior.ac.out >= 1 - G.EPS);
  const bad = clone(config);
  bad.exterior.ac.out = 0.25;
  assert.match(issuesMatching(bad, /R-10/).join('\n'), /needs 1'-0" clearance/);
});

test('R-11 the drain is on the pad and not under the AC unit', () => {
  assert.deepEqual(issuesMatching(config, /R-11/), []);
  const bad = clone(config);
  bad.exterior.drain.x = bad.exterior.ac.x + 1;
  bad.exterior.drain.out = bad.exterior.ac.out + 1;
  assert.match(issuesMatching(bad, /R-11/).join('\n'), /drain is underneath the AC unit/);
});

// ---------- the whole config passes ----------
test('R-00 room.config.js passes every validate() rule', () => {
  assert.deepEqual(G.validate(config), []);
});

// ---------- moving furniture ----------
test('G-05 pieces snap to the inch and stay inside the room when moved', () => {
  const room = { width: 11, length: 10, height: 8 };
  assert.equal(G.snapTo(3.51), 3.5, 'snaps to the nearest inch');
  near(G.snapTo(3 + 1 / 24), 3 + 1 / 12, 'half an inch rounds up to the next one');

  const f = { id: 'x', x: 1, z: 1, w: 4, d: 2, h: 2 };
  G.placeFloorItem(room, f, 2.02, 3.02);
  assert.deepEqual([f.x, f.z], [2, 3], 'moved and snapped');
  G.placeFloorItem(room, f, -5, 99);
  assert.deepEqual([f.x, f.z], [0, 8], 'clamped to the room, footprint included');
  assert.ok(G.rectInside(G.itemRect(f), G.roomRect(room)));

  const wall = { id: 'w', kind: 'wall', wall: 'back', from: 1, y: 3, w: 3, d: 0.5, h: 2 };
  G.placeWallItem(room, wall, 99, 99);
  assert.deepEqual([wall.from, wall.y], [room.width - 3, room.height - 2], 'clamped to wall and ceiling');
  G.placeWallItem(room, wall, -1, -1);
  assert.deepEqual([wall.from, wall.y], [0, 0]);
});

test('G-05 a quarter turn swaps the footprint about the piece\'s own centre', () => {
  const f = { x: 2, z: 3, w: 4, d: 1, facing: 'z+' };
  const before = { cx: f.x + f.w / 2, cz: f.z + f.d / 2 };
  Object.assign(f, G.rotatedItem(f));
  assert.deepEqual([f.w, f.d], [1, 4], 'w and d swap');
  assert.equal(f.facing, 'x+', 'and it turns a quarter step');
  assert.deepEqual([f.x + f.w / 2, f.z + f.d / 2], [before.cx, before.cz], 'the centre stays put');
  for (let i = 0; i < 3; i++) Object.assign(f, G.rotatedItem(f));
  assert.deepEqual([f.w, f.d, f.facing], [4, 1, 'z+'], 'four turns is a full circle');
});

test('moving a piece into the door swing or a window is reported, not prevented', () => {
  const cfg = bedroom();
  const sofa = cfg.furniture.find(f => f.id === 'sofa');
  const door = byId('door');
  const swing = G.doorSwing(config.room, door);
  G.placeFloorItem(cfg.room, sofa, swing.cx, 0);      // dragged into the doorway
  assert.deepEqual([sofa.x, sofa.z], [G.snapTo(swing.cx), 0], 'the move goes through');
  assert.match(G.validate(cfg).join('\n'), /R-04.*sofa is inside the swing of door/);

  const w = byId('window-1');
  const tall = clone(config);
  const zone = G.windowZone(config.room, w);
  const bookcase = { id: 'bookcase', x: 0, z: 0, w: 1.5, d: 1.5, h: w.sill + 2 };
  tall.furniture.push(bookcase);
  G.placeFloorItem(tall.room, bookcase, zone.x, zone.z);   // dragged in front of the window
  assert.match(G.validate(tall).join('\n'), /R-06.*bookcase .* blocks window-1/);

  // the cabinet is 3 ft tall, so it is allowed to live under a window
  const cab = config.furniture.find(f => f.id === 'cabinet');
  assert.ok(cab.h <= G.WINDOW_FURNITURE_MAX);
});

test('G-05 a wall piece turns in the plane of its wall', () => {
  const room = { width: 11, length: 10, height: 8 };
  const f = { id: 'm', kind: 'wall', wall: 'back', from: 3, y: 2, w: 1.5, d: 0.2, h: 5 };
  const centre = { a: f.from + f.w / 2, y: f.y + f.h / 2 };
  G.rotateItem(room, f);
  assert.deepEqual([f.w, f.h], [5, 1.5], 'w and h swap');
  assert.equal(f.d, 0.2, 'the projection out from the wall is untouched');
  assert.deepEqual([f.from + f.w / 2, f.y + f.h / 2], [centre.a, centre.y], 'about the panel centre');
  assert.equal(f.wall, 'back', 'and it stays on its wall');

  // a turn that would hang the piece off the end is pulled back on
  const wide = { id: 'w', kind: 'wall', wall: 'back', from: 0.2, y: 6, w: 1, d: 0.2, h: 6 };
  G.rotateItem(room, wide);
  assert.ok(wide.from >= 0 && wide.from + wide.w <= room.width + G.EPS, 'clamped onto the wall');
  assert.ok(wide.y >= 0 && wide.y + wide.h <= room.height + G.EPS, 'and under the ceiling');
});

test('G-05 nextWall sends a piece round, keeping how far along it sits', () => {
  const room = { width: 12, length: 6, height: 8 };
  const f = { id: 'm', kind: 'wall', wall: 'back', from: 0, y: 2, w: 2, d: 0.2, h: 2 };
  assert.deepEqual(G.nextWall(room, f), { wall: 'front', from: 0 }, 'flush at the start stays flush');
  f.from = 10;                                   // flush at the far end of a 12 ft wall
  const onLeft = G.nextWall(room, { ...f, wall: 'front' });
  assert.equal(onLeft.wall, 'left');
  assert.ok(Math.abs(onLeft.from - (room.length - f.w)) < G.EPS, 'still flush at the far end of a shorter wall');
  assert.equal(G.nextWall(room, { ...f, wall: 'right' }).wall, 'back', 'and round again');
});

// ---------- saving and loading a layout ----------
test('G-06 a layout round-trips through layoutOf/applyLayout', () => {
  const a = clone(config);
  const bed = a.furniture.find(f => f.id === 'bed');
  const board = a.furniture.find(f => f.id === 'board');
  G.placeFloorItem(a.room, bed, 1, 1);
  G.rotateItem(a.room, bed);
  G.rotateItem(a.room, board);
  a.furniture.find(f => f.id === 'vanity').enabled = true;
  const saved = JSON.parse(JSON.stringify(G.layoutOf(a)));

  const b = clone(config);
  const applied = G.applyLayout(b, saved);
  assert.equal(applied.length, config.furniture.length, 'every piece was placed');
  for (const f of a.furniture) {
    const g = b.furniture.find(x => x.id === f.id);
    for (const k of ['x', 'z', 'w', 'd', 'h', 'from', 'y', 'wall', 'facing', 'enabled']) {
      assert.ok(sameLen(g[k], f[k]), `${f.id}.${k} came back (got ${g[k]}, want ${f[k]})`);
    }
  }
  assert.deepEqual(G.validate(b), G.validate(a), 'and the rules see the same room');
});

test('G-06 applyLayout keeps names and shapes from the config, not the file', () => {
  const cfg = clone(config);
  const saved = G.layoutOf(cfg);
  assert.ok(!('name' in saved.furniture[0]) && !('shape' in saved.furniture[0]) && !('color' in saved.furniture[0]),
    'a layout stores positions only');
  G.applyLayout(cfg, saved);
  assert.equal(cfg.furniture.find(f => f.id === 'bed').name, 'Bed (queen)');
});

test('G-06 applyLayout ignores what it cannot trust and reports what it will not read', () => {
  const cfg = clone(config);
  const bed = cfg.furniture.find(f => f.id === 'bed');
  const was = { x: bed.x, z: bed.z, w: bed.w };
  const applied = G.applyLayout(cfg, {
    version: G.LAYOUT_VERSION,
    room: { width: 'wide', length: -3 },                 // junk dimensions are skipped
    furniture: [
      { id: 'bed', x: 'over there', z: null, w: NaN },   // junk positions are skipped
      { id: 'no-such-piece', x: 1, z: 1 },               // gone from the catalogue
      { id: 'rug', x: 99, z: 99 },                       // out of the room: clamped
    ],
  });
  assert.deepEqual(applied, ['bed', 'rug'], 'only pieces that still exist are touched');
  for (const k of ['x', 'z', 'w']) assert.ok(sameLen(bed[k], was[k]), `the bed's ${k} did not move`);
  assert.deepEqual([cfg.room.width, cfg.room.length], [config.room.width, config.room.length], 'the room did not change');
  const rug = cfg.furniture.find(f => f.id === 'rug');
  assert.ok(G.rectInside(G.itemRect(rug), G.roomRect(cfg.room)), 'the rug was pulled back inside the room');

  for (const junk of [null, 'a string', {}, { version: 1 }, { version: 3, furniture: [] }]) {
    assert.throws(() => G.applyLayout(clone(config), junk), /not a saved layout|not supported/);
  }
});

test('G-07 the sofa comes in cognac leather and olive, and the choice is saved', () => {
  const sofaOf = (c) => c.furniture.find(f => f.id === 'sofa');
  const cfg = clone(config), sofa = sofaOf(cfg);
  assert.deepEqual(sofa.finishes.map(x => [x.id, x.surface]),
    [['cognac-leather', 'leather'], ['olive-velvet', 'velvet'], ['olive-weave', 'weave']]);
  const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  for (const { id, hex } of sofa.finishes) {
    const [r, g, b] = rgb(hex);
    assert.ok(id.startsWith('olive') ? g > r && g > b : r > g && g > b, `${id} is the right side of brown/green`);
    assert.ok(P.lrv(hex) < 10, `${id} is deep`);
  }
  sofa.finish = 'olive-velvet';
  const back = clone(config);
  G.applyLayout(back, clone(G.layoutOf(cfg)));
  assert.equal(G.finishOf(sofaOf(back)).id, 'olive-velvet');
  G.applyLayout(back, { version: G.LAYOUT_VERSION, furniture: [{ id: 'sofa', finish: 'hot-pink' }] });
  assert.equal(G.finishOf(sofaOf(back)).id, 'olive-velvet', 'a finish that is not offered is ignored');
});

test('G-07 the sofa fits on the TV wall beside today\'s furniture', () => {
  const cfg = clone(config), sofa = cfg.furniture.find(f => f.id === 'sofa');
  const { replaces, ...spot } = sofa.otherSpot;
  Object.assign(sofa, spot, { enabled: true });
  for (const f of cfg.furniture) if (replaces.includes(f.id)) f.enabled = false;
  assert.deepEqual(G.validate(cfg), []);
});

test('G-06 a layout from before the rebuild keeps its pieces but not its room', () => {
  const cfg = clone(config);
  const applied = G.applyLayout(cfg, {
    version: 1, room: { width: ft(11, 1), length: ft(10, 5), height: 8 },
    furniture: [{ id: 'bed', enabled: true, x: 6, z: 3.75, w: 5, d: ft(6, 8), h: 2, facing: 'z-' }],
  });
  assert.deepEqual(applied, ['bed']);
  assert.deepEqual(cfg.room, config.room, 'the corrected room stands');
  assert.deepEqual(cfg.furniture.filter(G.isEnabled).map(f => f.id), ['bed'], 'pieces it never knew are off');
  assert.ok(G.insideRoom(cfg.room, G.itemRect(cfg.furniture.find(f => f.id === 'bed'))), 'and the bed is pulled inside');
});

// ---------- geometry unit tests ----------
test('G-01 wallPanels tiles the wall exactly around its openings', () => {
  const L = 10, H = 8;
  const openings = [
    { from: 1, width: 2.5, bottom: 0, top: 6.67 },   // door
    { from: 6, width: 3, bottom: 3, top: 7 },        // window
  ];
  const panels = G.wallPanels(L, H, openings);
  const area = panels.reduce((s, p) => s + p.w * p.h, 0);
  const openArea = openings.reduce((s, o) => s + o.width * (o.top - o.bottom), 0);
  assert.ok(Math.abs(area + openArea - L * H) < 1e-9, 'panel area + opening area = wall area');
  for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) {
    const a = panels[i], b = panels[j];
    const overlap = a.u < b.u + b.w - G.EPS && b.u < a.u + a.w - G.EPS && a.v < b.v + b.h - G.EPS && b.v < a.v + a.h - G.EPS;
    assert.equal(overlap, false, `panels ${i} and ${j} overlap`);
  }
  for (const p of panels) assert.ok(p.u >= 0 && p.u + p.w <= L + G.EPS && p.v >= 0 && p.v + p.h <= H + G.EPS);
  assert.equal(G.wallPanels(L, H, []).length, 1, 'a blank wall is a single panel');
});

test('G-02 wall frames map "from" onto the plan consistently', () => {
  const room = { width: 11, length: 10, height: 8 };
  assert.deepEqual(G.toWorld(G.wallFrame(room, 'back'), 2, 0), [2, 0]);
  assert.deepEqual(G.toWorld(G.wallFrame(room, 'front'), 2, 0), [2, 10]);
  assert.deepEqual(G.toWorld(G.wallFrame(room, 'left'), 3, 0), [0, 3]);
  assert.deepEqual(G.toWorld(G.wallFrame(room, 'right'), 3, 0), [11, 3]);
  // inward normals point into the room
  assert.deepEqual(G.toWorld(G.wallFrame(room, 'front'), 0, 1), [0, 9]);
  assert.deepEqual(G.toWorld(G.wallFrame(room, 'right'), 0, 1), [10, 0]);
  assert.throws(() => G.wallFrame(room, 'ceiling'));
});

test('G-03 feet-inches formatting', () => {
  assert.equal(G.fmtFt(ft(11, 1)), '11\'-1"');
  assert.equal(G.fmtFt(ft(10, 5)), '10\'-5"');
  assert.equal(G.fmtFt(8), '8\'-0"');
  assert.equal(G.fmtFt(0.5), '0\'-6"');
  assert.equal(G.fmtFt(-0.75), '-0\'-9"');
});

test('G-04 rectangle helpers', () => {
  const a = { x: 0, z: 0, w: 2, d: 2 }, b = { x: 1, z: 1, w: 2, d: 2 }, c = { x: 2, z: 0, w: 1, d: 1 };
  assert.equal(G.rectsOverlap(a, b), true);
  assert.equal(G.rectsOverlap(a, c), false, 'touching edges do not overlap');
  assert.deepEqual(G.rectIntersection(a, b), { x: 1, z: 1, w: 1, d: 1 });
  assert.equal(G.rectIntersection(a, c), null);
  assert.equal(G.rectInside({ x: 0.5, z: 0.5, w: 1, d: 1 }, a), true);
  assert.equal(G.rectInside(b, a), false);
  assert.equal(G.circleRectOverlap(0, 0, 1, { x: 0.9, z: 0.9, w: 1, d: 1 }), false, 'corner outside the circle');
  assert.equal(G.circleRectOverlap(0, 0, 1, { x: 0.5, z: 0.5, w: 1, d: 1 }), true);
});
