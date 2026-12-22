// items.js — item boxes and the four comeback items: boost, seeker orb, shield, oil.
import { SEG_LEN, TRACK_LENGTH, segmentAt } from './track-data.js';
import { hitKart } from './kart-physics.js';

export const ITEMS = {
  comet:  { name: 'COMET BOOST', icon: '»', color: '#ffb52e' },
  orb:    { name: 'SEEKER ORB',  icon: '◎', color: '#ff4d7e' },
  aegis:  { name: 'AEGIS SHIELD', icon: '⬢', color: '#39c2ff' },
  slick:  { name: 'OIL SLICK',   icon: '●', color: '#8a5cff' },
};
// Comeback weighting: the further back you are, the stronger the draw.
export function rollItem(position, fieldSize, rand) {
  const back = (position - 1) / Math.max(1, fieldSize - 1);   // 0 leading, 1 last
  const table = [
    ['slick', 0.30 - back * 0.18],
    ['aegis', 0.28],
    ['orb',   0.16 + back * 0.20],
    ['comet', 0.26 + back * 0.30],
  ];
  let r = rand() * table.reduce((s, [, w]) => s + w, 0);
  for (const [key, w] of table) { if ((r -= w) <= 0) return key; }
  return 'comet';
}

// Crossing an item row with a crate in reach grants an item if hands are empty.
export function collectItemBoxes(player, held, race, now) {
  const seg = segmentAt(player.z);
  for (const box of seg.boxes) {
    if (now - box.takenAt < 6) continue;
    if (Math.abs(player.x - box.x) < 0.42) {
      box.takenAt = now;
      if (!held.item && !held.rolling) { held.rolling = 0.85; race.flash('ITEM!'); return; }
    }
  }
}

export function useItem(held, player, rivals, race) {
  if (!held.item || player.spinTimer > 0) return;
  const key = held.item; held.item = null;
  if (key === 'comet') { player.boostTimer = Math.max(player.boostTimer, 2.1); race.flash('COMET BOOST!'); }
  if (key === 'aegis') { player.shieldTimer = 9; race.flash('AEGIS SHIELD UP'); }
  if (key === 'orb') {
    race.projectiles.push({ z: player.z + SEG_LEN * 2, x: player.x, speed: SEG_LEN * 96, life: 6 });
    race.flash('SEEKER ORB AWAY!');
  }
  if (key === 'slick') {
    race.slicks.push({ z: player.z - SEG_LEN * 1.6, x: player.x, life: 26, armedAt: race.time + 1.2 });
    race.flash('OIL SLICK DROPPED');
  }
}

const wrapDelta = (a, b) => {
  let d = (a - b) % TRACK_LENGTH;
  if (d > TRACK_LENGTH / 2) d -= TRACK_LENGTH;
  if (d < -TRACK_LENGTH / 2) d += TRACK_LENGTH;
  return d;
};

export function stepProjectilesAndSlicks(race, player, rivals, dt) {
  for (const orb of race.projectiles) {
    orb.z += orb.speed * dt; orb.life -= dt;
    // Homes on the nearest racer ahead; one hit, one spin, orb gone.
    let target = null, best = SEG_LEN * 3.2;
    for (const r of rivals) {
      const d = wrapDelta(r.z, orb.z);
      if (d > -SEG_LEN && d < best) { best = d; target = r; }
    }
    if (target) {
      orb.x += Math.max(-3 * dt, Math.min(3 * dt, target.x - orb.x));
      if (best < SEG_LEN * 0.9 && Math.abs(target.x - orb.x) < 0.55) {
        orb.life = 0;
        if (hitKart(target, race, null)) race.flash(`ORB HIT ${target.name}!`);
      }
    }
  }
  race.projectiles = race.projectiles.filter((o) => o.life > 0);
  for (const slick of race.slicks) {
    slick.life -= dt;
    if (race.time < slick.armedAt) continue;
    for (const kart of [player, ...rivals]) {
      if (Math.abs(wrapDelta(kart.z, slick.z)) < SEG_LEN * 0.8 && Math.abs(kart.x - slick.x) < 0.5) {
        slick.life = 0;
        hitKart(kart, race, kart === player ? 'OIL! YOU SPIN!' : null);
        if (kart !== player) race.flash(`${kart.name} HIT THE OIL!`);
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.life > 0);
}
