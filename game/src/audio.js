// audio.js — tiny WebAudio bleeps: engine hum, pickup, boost, hit, countdown.
let ctx = null, engineOsc = null, engineGain = null;
function ensureAudio() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
  return ctx;
}
addEventListener('pointerdown', ensureAudio, { once: true });
addEventListener('keydown', ensureAudio, { once: true });

export function beepEngine(speedPct, boosting) {
  if (!ctx || !engineOsc) return;
  engineOsc.frequency.value = 55 + speedPct * (boosting ? 210 : 160);
  engineGain.gain.value = speedPct > 0.02 ? 0.028 : 0;
}
function tone(freq, dur, type = 'square', vol = 0.06, slideTo = null) {
  if (!ensureAudio()) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
}
export const beepPickup = () => { tone(880, 0.12); setTimeout(() => tone(1320, 0.16), 90); };
export const beepBoost = () => tone(300, 0.35, 'sawtooth', 0.05, 980);
export const beepHit = () => tone(220, 0.3, 'square', 0.07, 70);
export const beepCount = (go) => tone(go ? 1046 : 523, go ? 0.45 : 0.18, 'square', 0.07);
