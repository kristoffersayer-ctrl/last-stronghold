// The path you draw on the map: a thin rainbow line whose colours drift slowly
// toward its end (Kris picked it). No flashing, no glow.
const HUES = [[255, 107, 107], [255, 169, 82], [255, 225, 102], [130, 214, 120], [104, 178, 250], [186, 138, 240]];
const STEP = 3; // px per piece of one colour
const LAP = 96; // px for all the colours once
const DRIFT = 1 / 6; // laps per second

// u: 0 to 1 is once around the rainbow.
export function hue(u) {
  const v = (((u % 1) + 1) % 1) * 6, i = Math.floor(v), f = v - i, a = HUES[i % 6], b = HUES[(i + 1) % 6];
  return a.map((c, k) => Math.round(c + (b[k] - c) * f)).join();
}

// Points every few pixels along the corners P, with the bends rounded off.
export function trail(P, r = 14) {
  const out = [];
  let [x, y] = P[0], left = 0;
  const go = (nx, ny) => {
    const d = Math.hypot(nx - x, ny - y);
    for (; left < d; left += STEP) out.push([x + ((nx - x) * left) / d, y + ((ny - y) * left) / d]);
    left -= d;
    x = nx; y = ny;
  };
  for (let i = 1; i < P.length; i++) {
    const [cx, cy] = P[i], to = P[i + 1];
    if (!to) { go(cx, cy); break; }
    const d = Math.hypot(cx - x, cy - y) || 1, e = Math.hypot(to[0] - cx, to[1] - cy) || 1, a = Math.min(r, d / 2), b = Math.min(r, e / 2);
    const ax = cx - ((cx - x) / d) * a, ay = cy - ((cy - y) / d) * a, bx = cx + ((to[0] - cx) / e) * b, by = cy + ((to[1] - cy) / e) * b;
    go(ax, ay);
    for (let k = 1; k <= 8; k++) { const u = k / 8, v = 1 - u; go(v * v * ax + 2 * u * v * cx + u * u * bx, v * v * ay + 2 * u * v * cy + u * u * by); }
  }
  out.push([x, y]);
  return out;
}

// Only what is inside the box (l, t, r, b) gets drawn.
export function drawRainbow(ctx, pts, t, box) {
  const near = (p) => p[0] > box.l - 8 && p[0] < box.r + 8 && p[1] > box.t - 8 && p[1] < box.b + 8;
  for (const dark of [true, false]) {
    ctx.lineWidth = dark ? 4 : 2;
    ctx.strokeStyle = 'rgba(10,6,16,0.2)';
    if (dark) ctx.beginPath();
    let on = false;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!near(a) && !near(b)) { on = false; continue; }
      if (!dark) { ctx.beginPath(); ctx.strokeStyle = `rgba(${hue((i * STEP) / LAP - t * DRIFT)},0.75)`; }
      if (!dark || !on) ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      on = true;
      if (!dark) ctx.stroke();
    }
    if (dark) ctx.stroke();
  }
}
