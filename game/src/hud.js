// hud.js — lap counter, position, item slot, speed, drift meter, minimap, results.
import { MINIMAP_POINTS, minimapPoint, TRACK_LENGTH } from './track-data.js';
import { ITEMS } from './items.js';

const ordinal = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
export const formatTime = (t) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};
function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(14,16,44,.78)';
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

export function renderHud(ctx, w, h, race, player, standings) {
  const place = standings.find((e) => e.isPlayer).place;
  ctx.textBaseline = 'alphabetic';
  // Lap + position, top left — the two numbers a kart racer lives by.
  panel(ctx, 22, 20, 252, 104);
  ctx.fillStyle = '#ffd94d'; ctx.font = '900 italic 44px Arial'; ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, race.totalLaps)}/${race.totalLaps}`, 40, 68);
  ctx.fillStyle = '#fff'; ctx.font = '800 27px Arial';
  ctx.fillText(`${ordinal(place)} of 8`, 42, 106);
  ctx.fillStyle = '#aebaff'; ctx.font = '700 19px Arial'; ctx.textAlign = 'right';
  ctx.fillText(formatTime(race.time), 258, 106);
  // Item slot, top right.
  panel(ctx, w - 196, 20, 174, 104);
  ctx.textAlign = 'center';
  if (race.held.rolling > 0) {
    const keys = Object.keys(ITEMS);
    const spin = ITEMS[keys[Math.floor(race.time * 14) % keys.length]];
    ctx.fillStyle = spin.color; ctx.font = '900 52px Arial';
    ctx.fillText(spin.icon, w - 109, 82);
    ctx.fillStyle = '#fff'; ctx.font = '800 16px Arial'; ctx.fillText('ROLLING…', w - 109, 110);
  } else if (race.held.item) {
    const item = ITEMS[race.held.item];
    ctx.fillStyle = item.color; ctx.font = '900 52px Arial';
    ctx.fillText(item.icon, w - 109, 82);
    ctx.fillStyle = '#fff'; ctx.font = '800 16px Arial'; ctx.fillText(item.name, w - 109, 110);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(w - 141, 38, 64, 64, 12); ctx.stroke();
    ctx.fillStyle = '#aebaff'; ctx.font = '800 15px Arial'; ctx.fillText('NO ITEM', w - 109, 120);
  }
  // Speed + drift meter, bottom right.
  const kmh = Math.round(player.speed / 12400 * 162);
  panel(ctx, w - 252, h - 128, 230, 106);
  ctx.textAlign = 'right'; ctx.fillStyle = player.boostTimer > 0 ? '#39e6ff' : '#fff';
  ctx.font = '900 italic 52px Arial';
  ctx.fillText(String(kmh), w - 96, h - 62);
  ctx.font = '800 20px Arial'; ctx.fillStyle = '#aebaff';
  ctx.fillText('km/h', w - 40, h - 62);
  ctx.textAlign = 'left'; ctx.font = '800 15px Arial'; ctx.fillStyle = '#fff';
  ctx.fillText('DRIFT', w - 234, h - 40);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath(); ctx.roundRect(w - 172, h - 52, 132, 14, 7); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1.6);
  ctx.fillStyle = player.driftCharge > 1.1 ? '#ff5fd2' : player.driftCharge > 0.55 ? '#ffb52e' : '#39e6ff';
  if (charge > 0) { ctx.beginPath(); ctx.roundRect(w - 172, h - 52, 132 * charge, 14, 7); ctx.fill(); }
  renderMinimap(ctx, 22, h - 236, 196, 214, player, standings);
  // Centre flash message (item hits, lap calls).
  if (race.flashText && race.time - race.flashAt < 1.7) {
    ctx.textAlign = 'center';
    ctx.font = '900 italic 46px Arial';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,16,64,.9)';
    ctx.strokeText(race.flashText, w / 2, h * 0.30);
    ctx.fillStyle = '#ffe873'; ctx.fillText(race.flashText, w / 2, h * 0.30);
  }
  if (player.inShortcut) {
    ctx.textAlign = 'center'; ctx.font = '900 italic 30px Arial';
    ctx.fillStyle = '#39e6ff'; ctx.fillText('PRISM CUT!', w / 2, h * 0.38);
  }
}

function renderMinimap(ctx, x, y, w, h, player, standings) {
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  MINIMAP_POINTS.forEach(([px, py], i) => {
    const sx = x + 16 + px * (w - 32), sy = y + 14 + py * (h - 40);
    i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4f63'; ctx.lineWidth = 5; ctx.stroke();
  // Chequer tick at the start line.
  const [fx, fy] = minimapPoint(0);
  ctx.fillStyle = '#fff'; ctx.fillRect(x + 16 + fx * (w - 32) - 7, y + 14 + fy * (h - 40) - 3, 14, 6);
  ctx.fillStyle = '#15172b'; ctx.fillRect(x + 16 + fx * (w - 32) - 7, y + 14 + fy * (h - 40) - 3, 7, 3);
  ctx.fillRect(x + 16 + fx * (w - 32), y + 14 + fy * (h - 40), 7, 3);
  for (const e of standings) {
    const [px, py] = minimapPoint(e.kart.z / TRACK_LENGTH);
    const sx = x + 16 + px * (w - 32), sy = y + 14 + py * (h - 40);
    ctx.fillStyle = e.color; ctx.strokeStyle = e.isPlayer ? '#fff' : 'rgba(0,0,0,.5)';
    ctx.lineWidth = e.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, e.isPlayer ? 8 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#aebaff'; ctx.font = '800 14px Arial'; ctx.textAlign = 'left';
  ctx.fillText('PRISM PEAK', x + 16, y + h - 10);
}

export function renderCountdown(ctx, w, h, value) {
  ctx.textAlign = 'center';
  ctx.font = '900 italic 104px Arial';
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(20,16,64,.92)';
  const text = value > 0 ? String(value) : 'GO!';
  ctx.strokeText(text, w / 2, h * 0.235);
  ctx.fillStyle = value > 0 ? '#ffd94d' : '#7ee83f';
  ctx.fillText(text, w / 2, h * 0.235);
  ctx.font = '800 22px Arial'; ctx.fillStyle = '#fff';
  ctx.fillText('Hold SHIFT + steer to drift · SPACE fires your item', w / 2, h * 0.925);
}

export function renderResults(ctx, w, h, standings, playerTime) {
  const place = standings.find((e) => e.isPlayer).place;
  panel(ctx, w / 2 - 300, 92, 600, 470, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d'; ctx.font = '900 italic 64px Arial';
  ctx.fillText(place === 1 ? 'YOU WIN!' : `FINISH ${ordinal(place).toUpperCase()}`, w / 2, 172);
  ctx.fillStyle = '#aebaff'; ctx.font = '700 22px Arial';
  ctx.fillText(`Your time ${formatTime(playerTime)} · Prism Peak · 3 laps`, w / 2, 208);
  standings.forEach((e, i) => {
    const y = 258 + i * 37;
    if (e.isPlayer) { ctx.fillStyle = 'rgba(255,217,77,.20)'; ctx.beginPath(); ctx.roundRect(w / 2 - 262, y - 27, 524, 34, 9); ctx.fill(); }
    ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(w / 2 - 224, y - 9, 11, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '800 24px Arial';
    ctx.fillText(`${e.place}.  ${e.name}`, w / 2 - 196, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#aebaff'; ctx.font = '700 21px Arial';
    ctx.fillText(e.kart.finished ? formatTime(e.kart.finishTime) : 'racing…', w / 2 + 238, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#fff'; ctx.font = '800 22px Arial';
  ctx.fillText('Press R to race again', w / 2, 540);
}
