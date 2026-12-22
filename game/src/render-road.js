// render-road.js — pseudo-3D road, sky, trackside prisms, item crates, boost pads.
import { SEGMENTS, SEG_LEN, ROAD_HALF, RUMBLE, SHORTCUT } from './track-data.js';

export const CAM_HEIGHT = 1150;
export const CAM_DEPTH = 0.84;            // 1 / tan(fov/2)
export const DRAW_SEGMENTS = 110;
export const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH;

const PALETTE = {
  skyTop: '#3a4fd8', skyMid: '#7fb2ff', skyLow: '#ffd9a0',
  grassA: '#3fae5a', grassB: '#35954e',
  roadA: '#4a4f63', roadB: '#43485c',
  kerbA: '#f4f6ff', kerbB: '#e83a4e',
  lane: '#ffe873', cut: '#173a5e', cutEdge: '#39e6ff',
};

function project(p, camX, camY, camZ, w, h) {
  const dz = Math.max(1, p.z - camZ);
  const scale = CAM_DEPTH / dz;
  p.screen = {
    x: Math.round(w / 2 + scale * (p.x - camX) * w / 2),
    y: Math.round(h / 2 - scale * (p.y - camY) * h / 2),
    w: Math.round(scale * ROAD_HALF * w / 2),
    scale,
  };
  return p.screen;
}
function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export function drawSkyAndPeaks(ctx, w, h, skyOffset) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.55, PALETTE.skyMid); g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, 44, 0, Math.PI * 2); ctx.fill();
  // Two parallax ridges of prism peaks.
  for (const [base, amp, color, speed] of [[0.52, 0.20, '#5b5fc4', 0.4], [0.58, 0.13, '#3d4a9e', 0.8]]) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h * base);
    for (let i = 0; i <= 14; i++) {
      const x = (i / 14) * w;
      const peak = Math.abs(Math.sin(i * 2.39 + skyOffset * speed)) * amp + (i % 3) * 0.02;
      ctx.lineTo(x, h * (base - peak));
      ctx.lineTo(x + w / 28, h * base);
    }
    ctx.lineTo(w, h * base); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#35954e'; ctx.fillRect(0, h * 0.56, w, h * 0.44);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 - skyOffset * 900) % (w + 240) + w + 240) % (w + 240) - 120;
    const cy = 40 + (i % 3) * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 58, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 38, cy + 5, 42, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSprite(ctx, kind, x, y, scale, w) {
  const s = scale * w / 2;
  if (s < 2) return;
  ctx.save(); ctx.translate(x, y);
  if (kind === 'pine') {
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-0.05 * s, -0.5 * s, 0.1 * s, 0.5 * s);
    ctx.fillStyle = '#1e7a46';
    for (let i = 0; i < 3; i++) {
      const tw = (0.85 - i * 0.2) * s, ty = -(0.45 + i * 0.55) * s;
      ctx.beginPath(); ctx.moveTo(-tw / 2, ty); ctx.lineTo(tw / 2, ty); ctx.lineTo(0, ty - 0.75 * s); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'crystal') {
    const cols = ['#39e6ff', '#b06bff', '#ff5fd2'];
    cols.forEach((c, i) => {
      ctx.fillStyle = c; ctx.globalAlpha = 0.92;
      const bx = (i - 1) * 0.34 * s, bh = (1.5 - Math.abs(i - 1) * 0.45) * s;
      ctx.beginPath(); ctx.moveTo(bx - 0.2 * s, 0); ctx.lineTo(bx, -bh); ctx.lineTo(bx + 0.2 * s, 0); ctx.closePath(); ctx.fill();
    });
    ctx.globalAlpha = 1;
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8b93b8';
    ctx.beginPath(); ctx.ellipse(0, -0.22 * s, 0.55 * s, 0.3 * s, 0, Math.PI, 0); ctx.fill();
  } else if (kind === 'banner') {
    ctx.fillStyle = '#2b2f4d'; ctx.fillRect(-0.04 * s, -2.1 * s, 0.08 * s, 2.1 * s);
    ctx.fillStyle = '#ff4d7e'; ctx.fillRect(0, -2.1 * s, 0.95 * s, 0.5 * s);
    ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.max(6, 0.34 * s)}px Arial`;
    ctx.fillText('PRISM', 0.08 * s, -1.74 * s);
  } else if (kind === 'grandstand') {
    ctx.fillStyle = '#2e3566'; ctx.fillRect(-1.5 * s, -1.15 * s, 3 * s, 1.15 * s);
    const crowd = ['#ffd94d', '#ff5fd2', '#39c2ff', '#7ee83f', '#ffffff'];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 16; c++) {
      ctx.fillStyle = crowd[(r * 16 + c) % crowd.length];
      ctx.fillRect((-1.42 + c * 0.18) * s, (-1.05 + r * 0.24) * s, 0.1 * s, 0.14 * s);
    }
    ctx.fillStyle = '#e83a4e'; ctx.fillRect(-1.6 * s, -1.32 * s, 3.2 * s, 0.16 * s);
  }
  ctx.restore();
}

function drawItemCrate(ctx, x, y, s, time) {
  const bob = Math.sin(time * 3 + x) * 0.06 * s;
  ctx.save(); ctx.translate(x, y - 0.55 * s + bob);
  const g = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
  g.addColorStop(0, '#ffe873'); g.addColorStop(1, '#ff8a3d');
  ctx.fillStyle = g; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, s * 0.06);
  const r = s * 0.16;
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, r); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7c2d12'; ctx.font = `900 ${s * 0.72}px Arial`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, s * 0.04);
  ctx.restore();
}

// Renders the road from the camera; returns projected segment screens for karts.
export function renderRoad(ctx, w, h, player, race) {
  const baseIndex = ((Math.floor(player.z / SEG_LEN) % SEGMENTS.length) + SEGMENTS.length) % SEGMENTS.length;
  const basePct = (player.z % SEG_LEN) / SEG_LEN;
  const playerSeg = SEGMENTS[(baseIndex + Math.floor(PLAYER_Z / SEG_LEN)) % SEGMENTS.length];
  const playerPct = ((player.z + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * playerPct;
  const maxY = h;
  let x = 0, dx = -(SEGMENTS[baseIndex].curve * basePct);
  const screens = new Map();
  let clipY = maxY;

  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = SEGMENTS[(baseIndex + n) % SEGMENTS.length];
    const looped = baseIndex + n >= SEGMENTS.length;
    const lapBase = Math.floor(player.z / (SEGMENTS.length * SEG_LEN)) * SEGMENTS.length * SEG_LEN;
    const camZ = player.z - lapBase;
    const segZ = seg.index * SEG_LEN + (looped ? SEGMENTS.length * SEG_LEN : 0);
    const p1 = { x: x, y: seg.y1, z: segZ };
    const p2 = { x: x + dx, y: seg.y2, z: segZ + SEG_LEN };
    x += dx; dx += seg.curve;
    project(p1, player.x * ROAD_HALF, playerY + CAM_HEIGHT, camZ, w, h);
    project(p2, player.x * ROAD_HALF, playerY + CAM_HEIGHT, camZ, w, h);
    seg.screen1 = p1.screen; seg.screen2 = p2.screen; seg.clip = clipY;
    screens.set(seg.index, seg);
    if (p1.screen.y >= clipY || p2.screen.y >= p1.screen.y) continue;
    const alt = Math.floor(seg.index / RUMBLE) % 2 === 0;
    const s1 = p1.screen, s2 = p2.screen;
    ctx.fillStyle = alt ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(0, s2.y, w, s1.y - s2.y);
    const kerb1 = s1.w * 0.14, kerb2 = s2.w * 0.14;
    poly(ctx, s1.x - s1.w - kerb1, s1.y, s1.x - s1.w, s1.y, s2.x - s2.w, s2.y, s2.x - s2.w - kerb2, s2.y, alt ? PALETTE.kerbA : PALETTE.kerbB);
    poly(ctx, s1.x + s1.w, s1.y, s1.x + s1.w + kerb1, s1.y, s2.x + s2.w + kerb2, s2.y, s2.x + s2.w, s2.y, alt ? PALETTE.kerbB : PALETTE.kerbA);
    const isFinish = seg.index === 0 || seg.index === 1;
    poly(ctx, s1.x - s1.w, s1.y, s1.x + s1.w, s1.y, s2.x + s2.w, s2.y, s2.x - s2.w, s2.y,
      isFinish ? '#f8f9ff' : (alt ? PALETTE.roadA : PALETTE.roadB));
    if (isFinish) {  // chequered start/finish band
      const cells = 10;
      for (let c = 0; c < cells; c++) {
        if ((c + seg.index) % 2) continue;
        const ax1 = s1.x - s1.w + (2 * s1.w * c) / cells, ax2 = s1.x - s1.w + (2 * s1.w * (c + 1)) / cells;
        const bx1 = s2.x - s2.w + (2 * s2.w * c) / cells, bx2 = s2.x - s2.w + (2 * s2.w * (c + 1)) / cells;
        poly(ctx, ax1, s1.y, ax2, s1.y, bx2, s2.y, bx1, s2.y, '#15172b');
      }
    } else if (alt) {  // dashed centre line + edge lines
      poly(ctx, s1.x - s1.w * 0.02, s1.y, s1.x + s1.w * 0.02, s1.y, s2.x + s2.w * 0.02, s2.y, s2.x - s2.w * 0.02, s2.y, PALETTE.lane);
    }
    // Prism cut shortcut lane beside the road.
    if (seg.index >= SHORTCUT.from && seg.index <= SHORTCUT.to) {
      const c1 = s1.x + s1.w * (SHORTCUT.laneX - 0.42), c1b = s1.x + s1.w * (SHORTCUT.laneX + 0.42);
      const c2 = s2.x + s2.w * (SHORTCUT.laneX - 0.42), c2b = s2.x + s2.w * (SHORTCUT.laneX + 0.42);
      poly(ctx, c1, s1.y, c1b, s1.y, c2b, s2.y, c2, s2.y, PALETTE.cut);
      poly(ctx, c1, s1.y, c1 + s1.w * 0.05, s1.y, c2 + s2.w * 0.05, s2.y, c2, s2.y, PALETTE.cutEdge);
      poly(ctx, c1b - s1.w * 0.05, s1.y, c1b, s1.y, c2b, s2.y, c2b - s2.w * 0.05, s2.y, PALETTE.cutEdge);
    }
    for (const pad of seg.pads) {
      const px1 = s1.x + s1.w * (pad.x - 0.34), px2 = s1.x + s1.w * (pad.x + 0.34);
      const qx1 = s2.x + s2.w * (pad.x - 0.34), qx2 = s2.x + s2.w * (pad.x + 0.34);
      poly(ctx, px1, s1.y, px2, s1.y, qx2, s2.y, qx1, s2.y, '#39e6ff');
      poly(ctx, (px1 + px2) / 2 - s1.w * 0.12, s1.y, (px1 + px2) / 2 + s1.w * 0.12, s1.y,
        (qx1 + qx2) / 2 + s2.w * 0.12, s2.y, (qx1 + qx2) / 2 - s2.w * 0.12, s2.y, '#eaffff');
    }
    clipY = s1.y;
  }
  // Far-to-near pass: sprites, crates, gantry, arches.
  for (let n = DRAW_SEGMENTS - 1; n >= 0; n--) {
    const seg = SEGMENTS[(baseIndex + n) % SEGMENTS.length];
    const s1 = seg.screen1;
    if (!s1 || s1.y > seg.clip + 4) continue;
    for (const spr of seg.sprites) {
      if (spr.kind === 'arch') { drawArch(ctx, seg, w, 'PRISM PEAK'); continue; }
      drawSprite(ctx, spr.kind, s1.x + s1.w * spr.x, s1.y, s1.scale * spr.scale, w);
    }
    if (seg.index === 3) drawArch(ctx, seg, w, 'FINISH');
    if (seg.index === SHORTCUT.from - 2) drawShortcutSign(ctx, seg, w);
    for (const box of seg.boxes) {
      if (race.time - box.takenAt < 6) continue;
      drawItemCrate(ctx, s1.x + s1.w * box.x, s1.y, Math.min(118, Math.max(4, s1.w * 0.34)), race.time);
    }
  }
  return screens;
}

function drawArch(ctx, seg, w, label) {
  const s = seg.screen1, half = s.w * 1.22, top = s.y - s.w * 0.92;
  if (s.w < 30 || s.w > 430) return;
  ctx.fillStyle = '#2b2f4d';
  ctx.fillRect(s.x - half - s.w * 0.07, top, s.w * 0.09, s.y - top);
  ctx.fillRect(s.x + half - s.w * 0.02, top, s.w * 0.09, s.y - top);
  const g = ctx.createLinearGradient(s.x - half, 0, s.x + half, 0);
  g.addColorStop(0, '#ff4d7e'); g.addColorStop(0.5, '#ffb52e'); g.addColorStop(1, '#39c2ff');
  ctx.fillStyle = g; ctx.fillRect(s.x - half, top, half * 2, s.w * 0.24);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 italic ${Math.max(9, s.w * 0.17)}px Arial`;
  ctx.fillText(label, s.x, top + s.w * 0.125);
  // Chequer trim under the banner.
  const cells = 16, cw = (half * 2) / cells;
  for (let c = 0; c < cells; c++) {
    ctx.fillStyle = c % 2 ? '#15172b' : '#fff';
    ctx.fillRect(s.x - half + c * cw, top + s.w * 0.24, cw, s.w * 0.055);
  }
}
function drawShortcutSign(ctx, seg, w) {
  const s = seg.screen1;
  if (s.w < 24 || s.w > 240) return;
  const x = s.x + s.w * 1.75, y = s.y;
  ctx.fillStyle = '#2b2f4d'; ctx.fillRect(x - 2, y - s.w * 0.62, 4, s.w * 0.62);
  ctx.fillStyle = '#0b2a4a'; ctx.strokeStyle = '#39e6ff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - s.w * 0.34, y - s.w * 1.02, s.w * 0.68, s.w * 0.42, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#aef4ff'; ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(8, s.w * 0.15)}px Arial`;
  ctx.fillText('PRISM CUT →', x, y - s.w * 0.74);
}
