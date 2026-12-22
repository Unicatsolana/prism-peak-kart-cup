// kart-physics.js — player kart motion: throttle, steering, drift charge, boost, spin.
import { SEG_LEN, TRACK_LENGTH, segmentAt, SHORTCUT } from './track-data.js';

export const MAX_SPEED = SEG_LEN * 62;      // ~12400 u/s flat out
export const BOOST_SPEED = SEG_LEN * 82;
export const OFFROAD_SPEED = SEG_LEN * 26;

export function makePlayerKart() {
  return {
    x: 0, z: 0, speed: 0, lap: 1, finished: false, finishTime: 0,
    driftDir: 0, driftCharge: 0, boostTimer: 0, spinTimer: 0, shieldTimer: 0,
    steerVisual: 0, offroad: false, inShortcut: false, wrongWay: false,
  };
}

export function stepPlayerKart(p, input, dt, race) {
  const seg = segmentAt(p.z);
  const speedPct = p.speed / MAX_SPEED;
  p.inShortcut = seg.index >= SHORTCUT.from && seg.index <= SHORTCUT.to && p.x > 1.05 && p.x < 2.05;
  p.offroad = Math.abs(p.x) > 1.02 && !p.inShortcut;

  if (p.spinTimer > 0) {                       // one full spin, then control returns
    p.spinTimer -= dt;
    p.speed = Math.max(0, p.speed - MAX_SPEED * 1.6 * dt);
    p.driftDir = 0; p.driftCharge = 0;
  } else {
    const boosting = p.boostTimer > 0;
    if (boosting) p.boostTimer -= dt;
    const cap = boosting ? BOOST_SPEED : (p.offroad ? OFFROAD_SPEED : MAX_SPEED);
    if (input.up) p.speed += MAX_SPEED * (boosting ? 0.85 : 0.42) * dt;
    else p.speed -= MAX_SPEED * 0.30 * dt;
    if (input.down) p.speed -= MAX_SPEED * 1.15 * dt;
    if (p.speed > cap) p.speed = Math.max(cap, p.speed - MAX_SPEED * 0.9 * dt);
    p.speed = Math.max(0, p.speed);

    // Steering bites harder with speed; drifting widens the arc and charges boost.
    const steer = input.left ? -1 : input.right ? 1 : input.mouseSteer;
    p.steerVisual += (steer - p.steerVisual) * Math.min(1, dt * 10);
    const wantDrift = input.drift && steer !== 0 && speedPct > 0.45;
    if (wantDrift && p.driftDir === 0) p.driftDir = Math.sign(steer);
    if (p.driftDir !== 0) {
      if (!input.drift || speedPct < 0.3) {    // release: spend the charge as boost
        if (p.driftCharge > 0.55) { p.boostTimer = Math.max(p.boostTimer, 0.7 + p.driftCharge * 0.9); race.flash('DRIFT BOOST!'); }
        p.driftDir = 0; p.driftCharge = 0;
      } else {
        p.driftCharge = Math.min(1.6, p.driftCharge + dt * (steer === p.driftDir ? 0.85 : 0.4));
        p.x += p.driftDir * dt * (1.55 + speedPct) ;
        p.speed -= MAX_SPEED * 0.05 * dt;
      }
    }
    p.x += steer * dt * (0.9 + speedPct * 1.5) * (p.driftDir ? 0.55 : 1);
    // Centrifugal push: fast through a bend without drifting and the kerb comes to you.
    p.x -= seg.curve * speedPct * speedPct * dt * 0.16 * (p.driftDir ? 0.35 : 1);
    p.x = Math.max(-2.35, Math.min(2.35, p.x));
  }
  if (p.shieldTimer > 0) p.shieldTimer -= dt;

  const prevLapProgress = p.z / TRACK_LENGTH;
  p.z += p.speed * dt;
  const lapProgress = p.z / TRACK_LENGTH;
  if (Math.floor(lapProgress) > Math.floor(prevLapProgress) && p.z > SEG_LEN * 4) {
    p.lap = Math.floor(lapProgress) + 1;
    race.onPlayerLap(p);
  }
  return seg;
}

// A hit spins the kart exactly once; a shield eats the hit instead.
export function hitKart(kart, race, label) {
  if (kart.shieldTimer > 0) { kart.shieldTimer = 0; race.flash('SHIELD BLOCKED IT!'); return false; }
  if (kart.spinTimer > 0) return false;
  kart.spinTimer = 1.15;
  if (label) race.flash(label);
  return true;
}
