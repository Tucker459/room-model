/*
 * Paint helpers shared by the viewer and the tests. Plain script: defines
 * window.RoomPaint in the browser, a CommonJS module in Node. See SPEC.md §4.2.
 *
 * All mixing happens in linear light, because that is how paint and light
 * actually average; hex values are ordinary sRGB.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RoomPaint = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const HEX = /^#[0-9a-f]{6}$/i;
  const CHALK = '#c9c5be';      // what a lime film lightens toward as it cures
  const MAX_DRY = 0.3;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

  const linearOf = (hex) => [1, 3, 5].map(i => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const hexOf = (lin) => '#' + lin.map(c =>
    Math.round(clamp(toSrgb(clamp(c, 0, 1)), 0, 1) * 255).toString(16).padStart(2, '0')).join('');

  // Light reflectance, 0-100: the number on the back of a paint chip.
  function lrv(hex) {
    const [r, g, b] = linearOf(hex);
    return 100 * (0.2126 * r + 0.7152 * g + 0.0722 * b);
  }

  // Limewash cures lighter than it goes on; amount 0 = exactly the chip.
  function driedLighter(hex, amount) {
    const a = clamp(amount || 0, 0, MAX_DRY), c = linearOf(CHALK);
    return a === 0 ? hex.toLowerCase() : hexOf(linearOf(hex).map((v, i) => v + (c[i] - v) * a));
  }

  /*
   * What colour a surface is. scheme 'today' is the room as photographed;
   * 'planned' is today plus whatever config.paint.planned overrides. A value
   * is a palette id or a custom #rrggbb.
   */
  function surfaceColor(paint, surfaceId, scheme) {
    const s = paint.surfaces.find(x => x.id === surfaceId);
    if (!s) throw new Error(`unknown surface "${surfaceId}"`);
    const value = scheme === 'today' ? s.today : (paint.planned[surfaceId] ?? s.today);
    const swatch = paint.palette.find(p => p.id === value);
    const chip = swatch ? swatch.hex : value;
    // colours sampled from the photos have already dried
    const hex = swatch?.existing ? chip.toLowerCase() : driedLighter(chip, paint.dryLighter);
    return { value, chip, hex, name: swatch ? swatch.name : `Custom ${chip}` };
  }

  const isPaintValue = (paint, v) =>
    typeof v === 'string' && (paint.palette.some(p => p.id === v) || HEX.test(v));

  // The part of the paint setup a saved layout carries, and putting it back.
  const paintOf = (paint) => ({
    planned: { ...paint.planned }, dryLighter: paint.dryLighter, limewash: paint.limewash,
  });
  function applyPaint(paint, saved) {
    if (!saved || typeof saved !== 'object') return;
    for (const s of paint.surfaces) {
      const v = saved.planned?.[s.id];
      if (isPaintValue(paint, v)) paint.planned[s.id] = v;
    }
    if (Number.isFinite(saved.dryLighter)) paint.dryLighter = clamp(saved.dryLighter, 0, MAX_DRY);
    if (typeof saved.limewash === 'boolean') paint.limewash = saved.limewash;
  }

  // ---------- limewash texture ----------
  function hash(x, y, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  const smooth = (t) => t * t * (3 - 2 * t);

  // Tileable cloudy brushwork, zero mean, about -1..1. Row-major size × size.
  function brushField(size, seed = 7) {
    // [cycles across, cycles up, weight]: broad clouds first, crossed strokes after
    const layers = [[3, 2, 0.8], [5, 4, 0.7], [12, 7, 0.55], [7, 14, 0.55], [29, 17, 0.35], [80, 80, 0.12]];
    const out = new Float32Array(size * size);
    layers.forEach(([fx, fy, w], k) => {
      for (let y = 0; y < size; y++) {
        const v = (y / size) * fy, y0 = Math.floor(v), ty = smooth(v - y0), y1 = (y0 + 1) % fy;
        for (let x = 0; x < size; x++) {
          const u = (x / size) * fx, x0 = Math.floor(u), tx = smooth(u - x0), x1 = (x0 + 1) % fx;
          const a = hash(x0, y0, seed + k), b = hash(x1, y0, seed + k);
          const c = hash(x0, y1, seed + k), d = hash(x1, y1, seed + k);
          out[y * size + x] += w * ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty);
        }
      }
    });
    let mean = 0;
    for (const v of out) mean += v / out.length;
    let sd = 0;
    for (const v of out) sd += (v - mean) ** 2 / out.length;
    const k = 1 / (2.4 * Math.sqrt(sd));
    for (let i = 0; i < out.length; i++) out[i] = clamp((out[i] - mean) * k, -1, 1);
    return out;
  }

  /*
   * RGBA pixels for a limewashed colour. Thin passes go chalky, heavy ones go
   * deeper; the average of the whole patch is pulled back to the requested
   * colour, so the texture never misreports the paint.
   */
  function limewashPixels(hex, field) {
    const base = linearOf(hex), chalk = linearOf(CHALK), n = field.length;
    const lin = new Float32Array(n * 3), sum = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const t = field[i];
      for (let c = 0; c < 3; c++) {
        const v = t > 0 ? base[c] + (chalk[c] - base[c]) * 0.05 * t + base[c] * 0.2 * t : base[c] * (1 + 0.24 * t);
        lin[i * 3 + c] = v; sum[c] += v;
      }
    }
    const fix = base.map((b, c) => (sum[c] ? (b * n) / sum[c] : 1));
    const px = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) px[i * 4 + c] = 255 * toSrgb(clamp(lin[i * 3 + c] * fix[c], 0, 1));
      px[i * 4 + 3] = 255;
    }
    return px;
  }

  return { HEX, MAX_DRY, linearOf, hexOf, lrv, driedLighter, surfaceColor, isPaintValue, paintOf, applyPaint, brushField, limewashPixels };
});
