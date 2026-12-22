// render-karts.js — kart sprites drawn from behind: body, driver, wheels, flames, shield.
import { SEG_LEN, segmentAt } from './track-data.js';

// One kart, centred at (x, y) on its ground line, width px wide.
export function drawKart(ctx, x, y, width, def, opts = {}) {
  const u = width / 100;
  const bounce = opts.bounce || 0;
  ctx.save();
  ctx.translate(x, y + bounce);
  if (opts.spinAngle) ctx.rotate(Math.sin(opts.spinAngle) * 0.5);
  if (opts.driftDir) ctx.rotate(opts.driftDir * 0.10);
  // Shadow
  ctx.fillStyle = 'rgba(10,12,30,.35)';
  ctx.beginPath(); ctx.ellipse(0, 2 * u, 52 * u, 10 * u, 0, 0, Math.PI * 2); ctx.fill();
  // Boost flames
  if (opts.boosting) {
    for (const side of [-1, 1]) {
      const fl = (34 + Math.sin((opts.time || 0) * 40 + side) * 9) * u;
      const g = ctx.createLinearGradient(side * 26 * u, 0, side * 26 * u, fl);
      g.addColorStop(0, '#eaffff'); g.addColorStop(0.35, '#39e6ff'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(side * 18 * u, -8 * u); ctx.lineTo(side * 34 * u, -8 * u);
      ctx.lineTo(side * 26 * u, fl); ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#17192b';
    ctx.beginPath(); ctx.roundRect(side * 50 * u - 13 * u, -30 * u, 26 * u, 32 * u, 7 * u); ctx.fill();
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath(); ctx.arc(side * 50 * u, -14 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.beginPath(); ctx.arc(side * 50 * u, -14 * u, 3.4 * u, 0, Math.PI * 2); ctx.fill();
  }
  // Body shell with a lighter top deck
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.roundRect(-46 * u, -44 * u, 92 * u, 34 * u, 14 * u); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.beginPath(); ctx.roundRect(-40 * u, -44 * u, 80 * u, 13 * u, 7 * u); ctx.fill();
  // Rear wing on struts
  ctx.fillStyle = def.trim;
  ctx.fillRect(-30 * u, -66 * u, 6 * u, 24 * u); ctx.fillRect(24 * u, -66 * u, 6 * u, 24 * u);
  ctx.beginPath(); ctx.roundRect(-52 * u, -78 * u, 104 * u, 15 * u, 6 * u); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `900 ${13 * u}px Arial`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (width > 46) ctx.fillText(def.name, 0, -70 * u);
  // Exhausts
  ctx.fillStyle = '#9aa3c7';
  ctx.fillRect(-34 * u, -16 * u, 13 * u, 9 * u); ctx.fillRect(21 * u, -16 * u, 13 * u, 9 * u);
  // Driver: suit, arms to the wheel, helmet with visor stripe
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.roundRect(-19 * u, -62 * u, 38 * u, 30 * u, 12 * u); ctx.fill();
  ctx.strokeStyle = def.trim; ctx.lineWidth = 9 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16 * u, -52 * u); ctx.lineTo(-30 * u, -38 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16 * u, -52 * u); ctx.lineTo(30 * u, -38 * u); ctx.stroke();
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(0, -74 * u, 17 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, -74 * u, 17 * u, Math.PI * 1.12, Math.PI * 1.88); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(-4 * u, -91 * u, 8 * u, 20 * u);
  // Shield bubble
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(57,194,255,.9)'; ctx.lineWidth = Math.max(2, 3 * u);
    ctx.fillStyle = 'rgba(57,194,255,.16)';
    ctx.beginPath(); ctx.ellipse(0, -42 * u, 62 * u, 52 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// Places every rival + projectile + slick into the projected road, far to near.
export function renderRacers(ctx, w, h, player, rivals, race, screens) {
  const items = [];
  for (const r of rivals) items.push({ z: r.z, kind: 'kart', r });
  for (const o of race.projectiles) items.push({ z: o.z, kind: 'orb', o });
  for (const s of race.slicks) items.push({ z: s.z, kind: 'slick', s });
  items.sort((a, b) => b.z - a.z);
  for (const it of items) {
    const rel = it.z - player.z;
    if (rel < -SEG_LEN * 2 || rel > SEG_LEN * 105) continue;
    const seg = segmentAt(it.z);
    const scr = screens.get(seg.index);
    if (!scr || !scr.screen1) continue;
    const pct = ((it.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const sx = scr.screen1.x + (scr.screen2.x - scr.screen1.x) * pct;
    const sy = scr.screen1.y + (scr.screen2.y - scr.screen1.y) * pct;
    const sw = scr.screen1.w + (scr.screen2.w - scr.screen1.w) * pct;
    if (sy > scr.clip + 6) continue;
    if (it.kind === 'kart') {
      const r = it.r;
      const width = Math.max(6, sw * 0.40);
      drawKart(ctx, sx + sw * r.x, sy, width, r, {
        boosting: r.boostTimer > 0, shield: r.shieldTimer > 0, time: race.time,
        spinAngle: r.spinTimer > 0 ? (1.15 - r.spinTimer) * Math.PI * 2 : 0,
        bounce: Math.sin(race.time * 14 + r.linePhase) * width * 0.012,
      });
      if (width > 54) {  // name plate so rivals read as racers, not traffic
        ctx.fillStyle = 'rgba(16,18,44,.72)';
        const label = `${r.name}`;
        ctx.font = '800 15px Arial'; ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width + 16;
        ctx.beginPath(); ctx.roundRect(sx + sw * r.x - tw / 2, sy - width * 1.02, tw, 21, 10); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(label, sx + sw * r.x, sy - width * 1.02 + 15);
      }
    } else if (it.kind === 'orb') {
      const r = Math.min(34, Math.max(3, sw * 0.11));
      const g = ctx.createRadialGradient(sx + sw * it.o.x, sy - r * 1.6, 1, sx + sw * it.o.x, sy - r * 1.6, r * 1.8);
      g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#ff4d7e'); g.addColorStop(1, 'rgba(255,77,126,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx + sw * it.o.x, sy - r * 1.6, r * 1.8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(24,16,54,.88)';
      ctx.beginPath(); ctx.ellipse(sx + sw * it.s.x, sy, sw * 0.30, Math.max(2, sw * 0.055), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(176,107,255,.55)';
      ctx.beginPath(); ctx.ellipse(sx + sw * it.s.x - sw * 0.08, sy - 1, sw * 0.12, Math.max(1, sw * 0.02), 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Drift sparks + smoke at the player's rear wheels.
export function renderDriftEffects(ctx, x, y, width, player, time) {
  if (!player.driftDir) return;
  const charge = player.driftCharge;
  const color = charge > 1.1 ? '#ff5fd2' : charge > 0.55 ? '#ffb52e' : '#39e6ff';
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const life = ((time * 3.1 + i * 0.37) % 1);
    const sx = x + side * width * 0.5 - player.driftDir * life * width * 0.55;
    const sy = y - life * width * 0.30;
    ctx.fillStyle = i % 3 ? color : 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.5, width * 0.028 * (1 - life)), 0, Math.PI * 2); ctx.fill();
  }
}
