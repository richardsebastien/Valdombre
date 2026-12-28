// Son : bruitages et ambiances enregistrés, musique générative.
import bin from '../assets/sons.bin';
let ac, master, music, low, bruits, salle, amb = {}, nbuf, vol = 0.7;
export function startAudio() {
  if (ac) { ac.resume(); return; } ac = new AudioContext(); master = ac.createGain(); master.gain.value = vol; const cp = ac.createDynamicsCompressor(), li = ac.createDynamicsCompressor(), am = ac.createGain(); for (const [k, v] of [['threshold', -15], ['knee', 12], ['ratio', 4], ['attack', 0.004], ['release', 0.2]]) cp[k].value = v; for (const [k, v] of [['threshold', -3], ['knee', 0], ['ratio', 20], ['attack', 0.001], ['release', 0.08]]) li[k].value = v; am.gain.value = 1.5; master.connect(cp).connect(am).connect(li).connect(ac.destination); // compression douce, puis limiteur : les coups gardent leur attaque
  nbuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 3.5, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 2.6); }
  const rv = ac.createConvolver(); rv.buffer = ir; music = ac.createGain(); music.gain.value = 0.3; const wet = ac.createGain(); wet.gain.value = 0.7; music.connect(master); music.connect(rv).connect(wet).connect(master);
  low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 1100; low.Q.value = 0.8; low.connect(music);
  bruits = ac.createGain(); bruits.gain.value = 1.15; bruits.connect(master); { const n = ac.sampleRate * 1.3 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * 0.45; q[i] = y * (1 - i / n) ** 3.4 * (i < 500 ? i / 500 : 1); } } salle = ac.createConvolver(); salle.buffer = b; const g = ac.createGain(); g.gain.value = 0.9; salle.connect(g).connect(master); } preparer();
}
export function setVolume(v) { vol = v; if (master) master.gain.setTargetAtTime(v, ac.currentTime, 0.05); }
const env = (g, a, d, v, t = ac.currentTime) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function tone(f0, f1, d, v, type = 'sine', out = master, a = 0.005, t = ac.currentTime) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, a, d, v, t); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + 0.05); }
// ---------------------------------------------------------------- Bruitages : vrais enregistrements, composés par tools/sons.js
const banc = {}, voix = [], dernier = {}, oreille = { x: 0, z: 0, yaw: 0 }, JUSTE = new Set(['heal', 'shard', 'tick', 'unlock', 'beacon', 'forge', 'ui', 'choix', 'cloche0', 'cloche1', 'cloche2', 'cloche3', 'cloche4']); // JUSTE : sons musicaux, jamais désaccordés
async function preparer() { const dv = new DataView(bin.buffer, bin.byteOffset), n = dv.getUint32(0, true), T = JSON.parse(new TextDecoder().decode(bin.subarray(4, 4 + n))); await Promise.all(Object.entries(T).map(async ([k, l]) => { const b = await Promise.all(l.map(([o, t]) => ac.decodeAudioData(bin.slice(4 + n + o, 4 + n + o + t).buffer).catch(() => null))); if (k[0] === '~') boucle(k.slice(1), b[0]); else banc[k] = b.filter(Boolean); })); }
function boucle(k, b) { if (!b || amb[k]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(bruits); s.start(0, Math.random() * b.duration); amb[k] = { g }; }
// n : nom ; v : force ; p : position dans le monde (gauche ou droite, étouffé au loin). Renvoie de quoi couper le son
export function sfx(n, v = 1, p) {
  const l = banc[n]; if (!l?.length || ac.state !== 'running' || !(v > 0.01)) return null; const t = ac.currentTime; if (t - (dernier[n]?.t ?? -1) < 0.028) return null;
  let i = Math.random() * l.length | 0; if (l.length > 1 && i === dernier[n]?.i) i = (i + 1) % l.length; dernier[n] = { t, i }; for (let k = voix.length; k--;) if (voix[k].fin < t) voix.splice(k, 1); const meme = voix.filter(o => o.n === n); if (meme.length > 4) meme[0].stop(0.03); else if (voix.length > 30) voix[0].stop(0.03);
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = l[i]; const r = s.playbackRate.value = JUSTE.has(n) ? 1 : 0.95 + Math.random() * 0.11; g.gain.value = Math.min(1.8, v) * (JUSTE.has(n) ? 1 : 0.88 + Math.random() * 0.2); let q = s, echo = 0.07;
  if (p) { const dx = p.x - oreille.x, dz = p.z - oreille.z, d = Math.hypot(dx, dz); if (d > 0.8) { const co = (dx * Math.cos(oreille.yaw) - dz * Math.sin(oreille.yaw)) / d, av = (-dx * Math.sin(oreille.yaw) - dz * Math.cos(oreille.yaw)) / d, f = ac.createBiquadFilter(), P = ac.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = Math.max(900, 19000 * Math.exp(-d / 34) * (av < 0 ? 0.6 + 0.4 * (1 + av) : 1)); P.pan.value = co * 0.8 * Math.min(1, d / 3.5); q.connect(f).connect(P); q = P; echo += Math.min(0.3, d * 0.006); } }
  q.connect(g).connect(bruits); const e = ac.createGain(); e.gain.value = echo; g.connect(e).connect(salle); s.start(); const o = { n, fin: t + l[i].duration / r, stop(d = 0.08) { const T = ac.currentTime; this.fin = Math.min(this.fin, T + d); g.gain.setTargetAtTime(0, T, d / 3); try { s.stop(T + d * 2); } catch { } } }; voix.push(o); return o;
}
// Silence des boucles d'ambiance en pause et au menu ; ambience() les remonte à la reprise
export function calme() { if (ac) for (const k in amb) amb[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.3); }
let next = 0, bar = 0, beat = 0, st = 0;
const drum = (t, f, d, v) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nbuf; b.type = 'highpass'; b.frequency.value = f; env(g, 0.002, d, v, t); s.connect(b).connect(g).connect(master); s.start(t, Math.random() * 2, d + 0.1); };
const DAY = [[174.6, 220, 261.6, 329.6], [130.8, 196, 246.9, 329.6], [146.8, 220, 261.6, 349.2], [196, 246.9, 293.7, 392]], NIGHT = [[146.8, 174.6, 220, 329.6], [116.5, 174.6, 220, 293.7], [130.8, 155.6, 196, 293.7], [110, 164.8, 220, 261.6]];
export function ambience(o) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, set = (k, v, d = 0.5) => amb[k]?.g.gain.setTargetAtTime(v, t, d); if (o.oreille) Object.assign(oreille, o.oreille);
  const raf = 0.75 + 0.25 * Math.sin(t * 0.31) + 0.18 * Math.sin(t * 0.83 + 1); set('vent', (0.16 + o.wind * 1.25) * raf); set('mer', o.sea * 0.65); set('pluie', o.rain * 0.68); set('feu', o.fire * 0.8); set('oiseaux', (o.oiseaux || 0) * (1 - o.night) * (1 - o.rain) * (o.combat ? 0.12 : 0.9), 1.2); set('gouffre', (o.gouffre || 0) * 0.9, 1.2); set('nuit', (o.grillons || 0) * o.night * (1 - o.rain) * (o.combat ? 0.25 : 0.9), 1.2);
  // Musique de combat : tambours, basse et cordes ; plus rapide et plus grave face au Gardien
  if (o.combat) {
    if (beat < t - 0.5) { beat = t + 0.05; st = 0; } const bpm = o.boss ? 148 : 126, q = 60 / bpm / 2, root = o.boss ? 41.2 : 55, SEQ = [0, 0, 3, 0, 5, 0, 3, -2];
    while (beat < t + 0.12) { const i = st % 16, B = beat, I = o.mood; if (i % 8 === 0 || i === 6 || (o.boss && i === 11)) tone(92, 38, 0.24, 0.5 * I, 'sine', master, 0.003, B); if (i % 8 === 4) { drum(B, 1700, 0.16, 0.24 * I); tone(180, 95, 0.12, 0.2 * I, 'triangle', master, 0.003, B); } if (i % 2) drum(B, 7000, 0.04, 0.05 * I); if (i > 12 && st % 32 > 16) tone(150 - i * 4, 70, 0.14, 0.24 * I, 'sine', master, 0.003, B);
      const n = root * 2 ** (SEQ[(st >> 1) % 8] / 12); if (i % 2 === 0 || o.boss) tone(n, n, q * 0.85, 0.12 * I, 'sawtooth', low, 0.008, B); if (i === 0) for (const k of o.boss ? [0, 3, 6, 12] : [0, 3, 7, 12]) { const f = root * 4 * 2 ** ((k + [0, -2, 3, -4][(st >> 4) % 4]) / 12); tone(f, f * 1.004, q * 14, 0.034 * I, 'sawtooth', low, 0.35, B); tone(f * 1.006, f, q * 14, 0.026 * I, 'sawtooth', low, 0.4, B); }
      if (o.boss && i % 4 === 2) { const f = root * 8 * 2 ** ([0, 3, 6, 5][(st >> 2) % 4] / 12); tone(f, f, q * 1.6, 0.045, 'square', low, 0.01, B); } st++; beat += q; }
  }
  if (t > next && !o.combat) { next = t + 7; const c = (o.night > 0.5 || o.combat ? NIGHT : DAY)[bar++ % 4]; for (const f of c) tone(f, f * 1.002, 6.5, 0.035, 'triangle', music, 2.6); tone(c[0] / 2, c[0] / 2, 6, 0.05, 'sine', music, 2); if (Math.random() < 0.75) for (let i = 0; i < 5; i++) if (Math.random() < 0.65) { const f = c[(Math.random() * 4) | 0] * (Math.random() < 0.5 ? 2 : 4); tone(f, f, 1.8, 0.035, 'sine', music, 0.01, t + 0.7 + i * (0.9 + (Math.random() < 0.3 ? 0.45 : 0))); }
  }
}
