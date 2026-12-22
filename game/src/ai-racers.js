// ai-racers.js — seven rival karts: racing lines, rubber-banding, item mischief.
import { SEG_LEN, TRACK_LENGTH, segmentAt } from './track-data.js';
import { MAX_SPEED, hitKart } from './kart-physics.js';

export const RACER_DEFS = [
  { name: 'YOU',   color: '#ffcf3f', trim: '#2456ff', skill: 1.00 },
  { name: 'VEX',   color: '#ff4d5e', trim: '#2b0a3d', skill: 0.985 },
  { name: 'MIRA',  color: '#39c2ff', trim: '#ffffff', skill: 0.972 },
  { name: 'ORIN',  color: '#7ee83f', trim: '#14532d', skill: 0.960 },
  { name: 'SABLE', color: '#b06bff', trim: '#ffd94d', skill: 0.948 },
  { name: 'PIP',   color: '#ff8a3d', trim: '#7c2d12', skill: 0.936 },
  { name: 'NOVA',  color: '#ff5fd2', trim: '#3b0764', skill: 0.924 },
  { name: 'JUNIPER', color: '#2ee6a8', trim: '#064e3b', skill: 0.912 },
];

export function makeRivals() {
  return RACER_DEFS.slice(1).map((def, i) => ({
    ...def,
    gridSlot: i,
    x: (i % 2 ? 0.48 : -0.48),
    // Two-wide grid: four rivals ahead of the player, three behind.
    z: -SEG_LEN * [6, 6, 1, 1, 24, 24, 29][i],
    speed: 0, lap: 1, finished: false, finishTime: 0,
    spinTimer: 0, shieldTimer: 0, boostTimer: 0,
    linePhase: i * 1.7, itemTimer: 9 + i * 4,
  }));
}

export function stepRivals(rivals, player, race, dt) {
  const playerTotal = player.z;
  for (const r of rivals) {
    if (r.finished) { r.speed = Math.max(0, r.speed - MAX_SPEED * dt * 0.4); r.z += r.speed * dt; continue; }
    const seg = segmentAt(r.z);
    if (r.spinTimer > 0) {
      r.spinTimer -= dt;
      r.speed = Math.max(0, r.speed - MAX_SPEED * 1.7 * dt);
    } else {
      // Rubber band keeps the pack honest: leaders ease, trailers find pace.
      const gap = (playerTotal - r.z) / TRACK_LENGTH;
      const band = Math.max(-0.035, Math.min(0.045, gap * 0.55));
      const curveCap = 1 - Math.min(0.30, Math.abs(seg.curve) * 0.045);
      let target = MAX_SPEED * r.skill * curveCap * (1 + band);
      if (r.boostTimer > 0) { r.boostTimer -= dt; target = MAX_SPEED * 1.28; }
      r.speed += Math.max(-MAX_SPEED * dt, Math.min(MAX_SPEED * 0.5 * dt, target - r.speed));
      // Racing line: apex the bend, wander a little so no two laps look alike.
      const apex = Math.max(-0.72, Math.min(0.72, -seg.curve * 0.14));
      const wantX = apex + Math.sin(race.time * 0.35 + r.linePhase) * 0.22;
      r.x += Math.max(-1.4 * dt, Math.min(1.4 * dt, wantX - r.x));
      // Rivals use items too: a boost when trailing, oil when you tail them.
      r.itemTimer -= dt;
      if (r.itemTimer <= 0) {
        r.itemTimer = 11 + ((r.linePhase * 37) % 9);
        const behind = playerTotal - r.z;
        if (behind > SEG_LEN * 6 && behind < SEG_LEN * 40) {
          race.slicks.push({ z: r.z - SEG_LEN * 1.6, x: r.x, life: 26, armedAt: race.time + 1.2 });
          race.flash(`${r.name} DROPPED OIL!`);
        } else if (behind < -SEG_LEN * 8) {
          r.boostTimer = 1.6;
        }
      }
    }
    if (r.shieldTimer > 0) r.shieldTimer -= dt;
    r.z += r.speed * dt;
    r.lap = Math.floor(r.z / TRACK_LENGTH) + 1;
    if (r.lap > race.totalLaps && !r.finished) { r.finished = true; r.finishTime = race.time; }
    // Bump: trading paint slows both, nobody spins from a nudge.
    const dz = r.z - player.z;
    if (Math.abs(dz) < SEG_LEN * 1.1 && Math.abs(r.x - player.x) < 0.42 && player.spinTimer <= 0) {
      player.x += (player.x < r.x ? -1 : 1) * dt * 1.6;
      player.speed = Math.min(player.speed, r.speed * 1.02);
    }
  }
}

// Standings by total distance; finishers lock in by finish time.
export function computeStandings(player, rivals) {
  const all = [{ ...RACER_DEFS[0], kart: player, isPlayer: true },
               ...rivals.map((r) => ({ name: r.name, color: r.color, kart: r, isPlayer: false }))];
  all.sort((a, b) => {
    if (a.kart.finished && b.kart.finished) return a.kart.finishTime - b.kart.finishTime;
    if (a.kart.finished) return -1;
    if (b.kart.finished) return 1;
    return b.kart.z - a.kart.z;
  });
  all.forEach((e, i) => { e.place = i + 1; });
  return all;
}
export { hitKart };
