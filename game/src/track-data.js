// track-data.js — the Prism Peak circuit: segment pieces, item rows, boost pads, shortcut.
export const SEG_LEN = 200;          // world units per road segment
export const ROAD_HALF = 2100;       // half road width in world units
export const RUMBLE = 3;             // segments per rumble-strip colour swap
export const TOTAL_LAPS = 3;

// Each piece: [segments, curve, hill]. Curve sign bends the road; hill raises it.
const PIECES = [
  [26, 0, 0],      // start straight under the finish gantry
  [30, 2, 6],      // gentle right climb
  [24, 0, -4],
  [34, -4, 0],     // long left sweeper — drift country
  [20, 0, 10],     // crest
  [28, 5, -8],     // tight right drop
  [22, -2, 0],
  [36, 0, 4],      // back straight, item row + boost pads
  [30, -6, 0],     // hairpin left
  [24, 3, 8],
  [26, 0, -6],     // prism cut shortcut runs beside this stretch
  [32, 4, 0],
  [22, -3, -4],
  [28, 0, 0],      // run to the line
];

function buildSegments() {
  const segs = [];
  let y = 0;
  for (const [count, curve, hill] of PIECES) {
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const ease = t * t * (3 - 2 * t);
      const yNext = y + hill * 46 * (ease - (i ? ((i - 1) / count) ** 2 * (3 - 2 * (i - 1) / count) : 0));
      segs.push({
        index: segs.length,
        curve: curve * Math.sin(Math.PI * Math.min(1, t * 1.15)),
        y1: y, y2: yNext,
        sprites: [], boxes: [], pads: [],
      });
      y = yNext;
    }
  }
  // Close the loop vertically so lap two starts where lap one did.
  const drift = y / segs.length;
  segs.forEach((s, i) => { s.y1 -= drift * i; s.y2 -= drift * (i + 1); });
  return segs;
}

export const SEGMENTS = buildSegments();
export const TRACK_LENGTH = SEGMENTS.length * SEG_LEN;
export const segmentAt = (z) => SEGMENTS[Math.floor((((z % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH) / SEG_LEN)];

// Item-box rows: three floating crates across the road, respawn after a few seconds.
export const ITEM_ROWS = [0.06, 0.30, 0.52, 0.74, 0.92].map((f) => Math.floor(f * SEGMENTS.length));
for (const row of ITEM_ROWS) {
  for (const x of [-0.62, 0, 0.62]) SEGMENTS[row].boxes.push({ x, takenAt: -99 });
}
// Boost pads on the racing line and through the shortcut.
for (const f of [0.40, 0.41, 0.665, 0.675, 0.685, 0.965]) {
  SEGMENTS[Math.floor(f * SEGMENTS.length)].pads.push({ x: f > 0.6 && f < 0.7 ? 1.55 : 0 });
}
// The prism cut: a glowing side lane (x beyond the kerb) that skips the long
// right-hander. Narrow, barrier-lined, pad-boosted — faster if you hold it.
export const SHORTCUT = { from: Math.floor(0.645 * SEGMENTS.length), to: Math.floor(0.705 * SEGMENTS.length), laneX: 1.55 };
// Trackside dressing: prism crystals, pines, banners, grandstand near the line.
const DRESSING = ['crystal', 'pine', 'banner', 'crystal', 'pine', 'rock'];
SEGMENTS.forEach((s, i) => {
  if (i % 7 === 0) s.sprites.push({ kind: DRESSING[(i / 7) % DRESSING.length | 0], x: -2.6 - (i % 3) * 0.5, scale: 1 });
  if (i % 7 === 3) s.sprites.push({ kind: DRESSING[(i / 7 + 3) % DRESSING.length | 0], x: 2.6 + (i % 2) * 0.6, scale: 1 });
  if (i === 190) s.sprites.push({ kind: 'arch', x: 0, scale: 1 });
});
SEGMENTS[2].sprites.push({ kind: 'grandstand', x: -3.4, scale: 1.4 });
SEGMENTS[6].sprites.push({ kind: 'grandstand', x: 3.4, scale: 1.4 });

// Minimap outline, hand-traced to match the piece order above.
export const MINIMAP_POINTS = [
  [0.50, 0.94], [0.62, 0.90], [0.78, 0.78], [0.86, 0.60], [0.80, 0.42],
  [0.62, 0.34], [0.46, 0.40], [0.34, 0.28], [0.20, 0.30], [0.13, 0.46],
  [0.22, 0.62], [0.36, 0.70], [0.34, 0.84], [0.42, 0.92],
];
export function minimapPoint(progress) {
  const pts = MINIMAP_POINTS, n = pts.length;
  const f = (((progress % 1) + 1) % 1) * n, i = Math.floor(f), t = f - i;
  const a = pts[i % n], b = pts[(i + 1) % n];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
