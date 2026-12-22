// main.js — Prism Peak Kart Cup: race state, input, fixed-step loop, shot staging.
import { SEG_LEN, TRACK_LENGTH, TOTAL_LAPS, segmentAt } from './track-data.js';
import { makePlayerKart, stepPlayerKart, MAX_SPEED } from './kart-physics.js';
import { makeRivals, stepRivals, computeStandings, RACER_DEFS } from './ai-racers.js';
import { collectItemBoxes, useItem, rollItem, stepProjectilesAndSlicks } from './items.js';
import { drawSkyAndPeaks, renderRoad } from './render-road.js';
import { drawKart, renderRacers, renderDriftEffects } from './render-karts.js';
import { renderHud, renderCountdown, renderResults } from './hud.js';
import { beepEngine, beepPickup, beepBoost, beepHit, beepCount } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const titleCard = document.getElementById('title-card');

const input = { up: false, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
let player, rivals, race, standings;

function newRace() {
  player = makePlayerKart();
  player.z = -SEG_LEN * 18;               // fifth on the grid, pack ahead to chase
  player.x = -0.48;
  rivals = makeRivals();
  race = {
    phase: 'countdown', count: 3.999, time: 0, totalLaps: TOTAL_LAPS,
    held: { item: null, rolling: 0 }, projectiles: [], slicks: [],
    flashText: '', flashAt: -9, skyOffset: 0, confetti: [],
    flash(text) { this.flashText = text; this.flashAt = this.time; },
    onPlayerLap(p) {
      if (p.lap > TOTAL_LAPS && !p.finished) {
        p.finished = true; p.finishTime = this.time; this.phase = 'finished';
        this.flash('FINISH!');
        for (let i = 0; i < 140; i++) this.confetti.push({
          x: Math.random() * W, y: -20 - Math.random() * 240,
          vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 160,
          c: ['#ffd94d', '#ff5fd2', '#39c2ff', '#7ee83f', '#ff8a3d'][i % 5], r: Math.random() * 6,
        });
      } else if (p.lap === TOTAL_LAPS) this.flash('FINAL LAP!');
      else this.flash(`LAP ${p.lap}!`);
    },
  };
  standings = computeStandings(player, rivals);
}

function step(dt) {
  if (race.phase === 'countdown') {
    const before = Math.ceil(race.count);
    race.count -= dt;
    if (Math.ceil(race.count) !== before && race.count > 0) beepCount(false);
    if (race.count <= 0) { race.phase = 'racing'; race.flash('GO!'); beepCount(true); }
    return;
  }
  race.time += dt;
  const racing = race.phase === 'racing';
  stepPlayerKart(player, racing ? input : { ...input, up: false }, dt, race);
  stepRivals(rivals, player, race, dt);
  if (racing) {
    collectItemBoxes(player, race.held, race, race.time);
    if (race.held.rolling > 0) {
      race.held.rolling -= dt;
      if (race.held.rolling <= 0) {
        const place = standings.find((e) => e.isPlayer).place;
        race.held.item = rollItem(place, 8, Math.random);
        beepPickup();
      }
    }
    // Boost pads kick once per crossing.
    const seg = segmentAt(player.z);
    for (const pad of seg.pads) {
      if (Math.abs(player.x - pad.x) < 0.40 && player.boostTimer < 0.35) {
        player.boostTimer = 0.85; race.flash('BOOST PAD!'); beepBoost();
      }
    }
    stepProjectilesAndSlicks(race, player, rivals, dt);
  }
  race.skyOffset += segmentAt(player.z).curve * (player.speed / MAX_SPEED) * dt * 0.02;
  standings = computeStandings(player, rivals);
  beepEngine(player.speed / MAX_SPEED, player.boostTimer > 0);
}

function draw() {
  drawSkyAndPeaks(ctx, W, H, race.skyOffset);
  const screens = renderRoad(ctx, W, H, player, race);
  renderRacers(ctx, W, H, player, rivals, race, screens);
  // Player kart, big at the bottom centre — the hero of every frame.
  const kartW = 300, kartX = W / 2 + player.steerVisual * 26, kartY = H - 18;
  renderDriftEffects(ctx, kartX, kartY, kartW, player, race.time);
  drawKart(ctx, kartX, kartY, kartW, RACER_DEFS[0], {
    boosting: player.boostTimer > 0, shield: player.shieldTimer > 0, time: race.time,
    driftDir: player.driftDir,
    spinAngle: player.spinTimer > 0 ? (1.15 - player.spinTimer) * Math.PI * 2 : 0,
    bounce: Math.sin(race.time * 16) * (player.speed / MAX_SPEED) * 3,
  });
  renderHud(ctx, W, H, race, player, standings);
  if (race.phase === 'countdown') renderCountdown(ctx, W, H, Math.max(0, Math.ceil(race.count)));
  if (race.phase === 'finished') {
    for (const c of race.confetti) {
      c.x += c.vx * 0.016; c.y += c.vy * 0.016; c.r += 0.08;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
      ctx.fillStyle = c.c; ctx.fillRect(-6, -3, 12, 6); ctx.restore();
    }
    renderResults(ctx, W, H, standings, player.finishTime);
  }
}

let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  const dt = 1 / 60;
  while (acc >= dt) { step(dt); acc -= dt; }
  draw();
  requestAnimationFrame(frame);
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};
addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space') { useItem(race.held, player, rivals, race); e.preventDefault(); }
  if (e.code === 'KeyR') { newRace(); titleCard.classList.add('hidden'); }
  if (e.code === 'Enter' && race.phase === 'countdown') titleCard.classList.add('hidden');
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  input.mouseSteer = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.4));
});
canvas.addEventListener('pointerdown', () => useItem(race.held, player, rivals, race));
document.getElementById('start-button').addEventListener('click', () => {
  titleCard.classList.add('hidden'); newRace();
});

// Screenshot staging: ?shot=grid|race|drift|finish freezes a real race state.
function stageShot(name) {
  titleCard.classList.add('hidden');
  newRace();
  if (name === 'grid') { race.count = 2.4; race.time = 0; return; }
  race.phase = 'racing';
  const place = (kart, frac, x, speedFrac) => {
    kart.z = frac * TRACK_LENGTH; kart.x = x; kart.speed = MAX_SPEED * speedFrac;
    kart.lap = Math.floor(frac) + 1;
  };
  const segFrac = (segs) => segs * SEG_LEN / TRACK_LENGTH;
  if (name === 'race') {
    race.time = 74.32;
    place(player, 1.27, -0.25, 1.0); player.lap = 2; player.boostTimer = 1.4;
    race.held.item = 'orb'; race.flash('SEEKER ORB READY'); race.flashAt = race.time;
    rivals.forEach((r, i) => place(r, 1.27 + segFrac([26, 20, 15, -14, -20, -27, -34][i]),
      [-0.55, 0.4, -0.1, 0.65, -0.7, 0.15, -0.35][i], 0.97));
    race.projectiles.push({ z: player.z + SEG_LEN * 11, x: -0.1, speed: 0, life: 9 });
  } else if (name === 'drift') {
    race.time = 121.08;
    place(player, 0.60, 0.55, 0.94); player.lap = 1;
    player.driftDir = -1; player.driftCharge = 1.25; player.steerVisual = -1;
    race.held.item = 'aegis'; player.shieldTimer = 6;
    race.flash('DRIFT CHARGED!'); race.flashAt = race.time;
    rivals.forEach((r, i) => place(r, 0.60 + segFrac([24, 17, -16, -22, -29, -36, -43][i]),
      [0.5, -0.6, 0.1, -0.3, 0.7, -0.15, 0.35][i], 0.95));
  } else if (name === 'finish') {
    race.time = 187.44;
    place(player, 3.012, 0, 0.9); player.lap = 4; player.finished = true; player.finishTime = 187.44;
    race.phase = 'finished'; race.flash('FINISH!'); race.flashAt = race.time;
    rivals.forEach((r, i) => {
      place(r, 3.012 - segFrac(16 + i * 7), [-0.5, 0.45, -0.15, 0.6, -0.65, 0.2, -0.35][i], 0.9);
      if (i < 2) { r.finished = true; r.finishTime = 189.1 + i * 1.7; r.z = 3.008 * TRACK_LENGTH - i * SEG_LEN * 8; }
    });
    for (let i = 0; i < 160; i++) race.confetti.push({
      x: (i * 83) % W, y: (i * 47) % (H * 0.8), vx: 0, vy: 0,
      c: ['#ffd94d', '#ff5fd2', '#39c2ff', '#7ee83f', '#ff8a3d'][i % 5], r: i,
    });
  }
  standings = computeStandings(player, rivals);
}

newRace();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) { stageShot(shot); draw(); }
else requestAnimationFrame(frame);
