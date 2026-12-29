// Son : bruitages et ambiances enregistrés, musique générative.
import bin from '../assets/sons.bin';
import { musicien } from './musique.js';
let ac, master, music, batterie, low, bruits, salle, amb = {}, nbuf, vol = 0.7;
export function startAudio() {
  if (ac) { ac.resume(); return; } ac = new AudioContext(); master = ac.createGain(); master.gain.value = vol; const cp = ac.createDynamicsCompressor(), li = ac.createDynamicsCompressor(), am = ac.createGain(); for (const [k, v] of [['threshold', -15], ['knee', 12], ['ratio', 4], ['attack', 0.004], ['release', 0.2]]) cp[k].value = v; for (const [k, v] of [['threshold', -3], ['knee', 0], ['ratio', 20], ['attack', 0.001], ['release', 0.08]]) li[k].value = v; am.gain.value = 1.5; master.connect(cp).connect(am).connect(li).connect(ac.destination); // compression douce, puis limiteur : les coups gardent leur attaque
  nbuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 3.5, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 2.6); }
  const rv = ac.createConvolver(); rv.buffer = ir; music = ac.createGain(); music.gain.value = 0.3 * vMus; const wet = ac.createGain(); wet.gain.value = 0.7; music.connect(master); music.connect(rv).connect(wet).connect(master);
  low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 1100; low.Q.value = 0.8; low.connect(music);
  bruits = ac.createGain(); bruits.gain.value = 1.15; bruits.connect(master); fond = ac.createGain(); fond.gain.value = vAmb; fond.connect(bruits); batterie = ac.createGain(); batterie.gain.value = vMus; batterie.connect(master); { const n = ac.sampleRate * 1.3 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * 0.45; q[i] = y * (1 - i / n) ** 3.4 * (i < 500 ? i / 500 : 1); } } salle = ac.createConvolver(); salle.buffer = b; const g = ac.createGain(); g.gain.value = 0.9; salle.connect(g).connect(master); } air(); preparer();
}
let vMus = 1, vAmb = 1, fond = null;
export function setVolume(v, m = vMus, a = vAmb) { vol = v; vMus = m; vAmb = a; if (!master) return; const t = ac.currentTime; master.gain.setTargetAtTime(v, t, 0.05); music.gain.setTargetAtTime(0.3 * m, t, 0.05); batterie.gain.setTargetAtTime(m, t, 0.05); fond.gain.setTargetAtTime(a, t, 0.05); }
const env = (g, a, d, v, t = ac.currentTime) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function tone(f0, f1, d, v, type = 'sine', out = master, a = 0.005, t = ac.currentTime) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, a, d, v, t); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + 0.05); }
// ---------------------------------------------------------------- Bruitages : vrais enregistrements, composés par tools/sons.js
const banc = {}, voix = [], dernier = {}, oreille = { x: 0, z: 0, yaw: 0 }, JUSTE = new Set(['heal', 'shard', 'tick', 'unlock', 'beacon', 'forge', 'ui', 'choix', 'cloche0', 'cloche1', 'cloche2', 'cloche3', 'cloche4', 'etoile']); // JUSTE : sons musicaux, jamais désaccordés
async function preparer() { const dv = new DataView(bin.buffer, bin.byteOffset), n = dv.getUint32(0, true), T = JSON.parse(new TextDecoder().decode(bin.subarray(4, 4 + n))); await Promise.all(Object.entries(T).map(async ([k, l]) => { const b = await Promise.all(l.map(([o, t]) => ac.decodeAudioData(bin.slice(4 + n + o, 4 + n + o + t).buffer).catch(() => null))); if (k[0] === '~') boucle(k.slice(1), b[0]); else banc[k] = b.filter(Boolean); })); }
// Air des souterrains : deux souffles calculés, de durées différentes, dont la force ondule. Leur somme ne se répète qu'au bout de douze minutes
function air() {
  const sr = 12000; for (const [T, a, b, v] of [[23, 0.11, 0.24, 1], [31, 0.17, 0.36, 0.6]]) { const n = sr * T, B = ac.createBuffer(2, n, sr), x = sr * 2; for (let c = 0; c < 2; c++) { const d = B.getChannelData(c), q = new Float32Array(n + x), ph = [0, 1, 2, 3].map(() => Math.random() * 6.283); let l = 0, h = 0, m = 0, e = 0; for (let i = 0; i < n + x; i++) { l += (Math.random() * 2 - 1 - l) * b; m += (l - m) * b; h += (m - h) * a; const t = i / n * 6.283; q[i] = (m - h) * (0.62 + 0.2 * Math.sin(t * 2 + ph[0]) + 0.14 * Math.sin(t * 5 + ph[1]) + 0.1 * Math.sin(t * 9 + ph[2])); e += q[i] * q[i]; } const g = 0.019 * v / Math.sqrt(e / (n + x)); for (let i = 0; i < n; i++) { const k = i / x; d[i] = g * (k < 1 ? q[i] * Math.sin(k * 1.5708) + q[n + i] * Math.cos(k * 1.5708) : q[i]); } } boucle('air' + T, B); }
}
function boucle(k, b) { if (!b || amb[k]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(fond); s.start(0, Math.random() * b.duration); amb[k] = { g }; }
// n : nom ; v : force ; p : position dans le monde (gauche ou droite, étouffé au loin). Renvoie de quoi couper le son
export function sfx(n, v = 1, p) {
  const l = banc[n]; if (!l?.length || ac.state !== 'running' || !(v > 0.01)) return null; const t = ac.currentTime; if (t - (dernier[n]?.t ?? -1) < 0.028) return null;
  let i = Math.random() * l.length | 0; if (l.length > 1 && i === dernier[n]?.i) i = (i + 1) % l.length; dernier[n] = { t, i }; for (let k = voix.length; k--;) if (voix[k].fin < t) voix.splice(k, 1); const meme = voix.filter(o => o.n === n); if (n === 'boom') v /= 1 + 0.4 * meme.length; if (meme.length > (n === 'boom' ? 2 : 4)) meme[0].stop(n === 'boom' ? 0.15 : 0.03); else if (voix.length > 30) voix[0].stop(0.03);
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = l[i]; const r = s.playbackRate.value = JUSTE.has(n) ? 1 : 0.95 + Math.random() * 0.11; g.gain.value = Math.min(1.8, v) * (JUSTE.has(n) ? 1 : 0.88 + Math.random() * 0.2); let q = s, echo = 0.07;
  if (p) { const dx = p.x - oreille.x, dz = p.z - oreille.z, d = Math.hypot(dx, dz); if (d > 0.8) { const co = (dx * Math.cos(oreille.yaw) - dz * Math.sin(oreille.yaw)) / d, av = (-dx * Math.sin(oreille.yaw) - dz * Math.cos(oreille.yaw)) / d, f = ac.createBiquadFilter(), P = ac.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = Math.max(900, 19000 * Math.exp(-d / 34) * (av < 0 ? 0.6 + 0.4 * (1 + av) : 1)); P.pan.value = co * 0.8 * Math.min(1, d / 3.5); q.connect(f).connect(P); q = P; echo += Math.min(0.3, d * 0.006); } }
  q.connect(g).connect(bruits); const e = ac.createGain(); e.gain.value = echo; g.connect(e).connect(salle); s.start(); const o = { n, fin: t + l[i].duration / r, stop(d = 0.08) { const T = ac.currentTime; this.fin = Math.min(this.fin, T + d); g.gain.setTargetAtTime(0, T, d / 3); try { s.stop(T + d * 2); } catch { } } }; voix.push(o); return o;
}
// Silence des boucles d'ambiance en pause et au menu ; ambience() les remonte à la reprise
export function calme() { if (ac && zik) { zik.silence(ac.currentTime); next = ac.currentTime + 2; } if (ac) for (const k in amb) amb[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.3); }
// Accords des souterrains, un jeu par décor : quintes ouvertes, au-dessus du registre qui bourdonne
const GROTTES = [[[146.8, 220, 329.6], [130.8, 196, 293.7]], [[164.8, 246.9, 370], [146.8, 220, 293.7]], [[196, 293.7, 440], [174.6, 261.6, 392]], [[138.6, 207.7, 277.2], [123.5, 185, 311.1]]];
let goutteT = 0, pierreT = 0;
// Gouttes et craquements isolés, chacun à son endroit, jamais au même rythme
function souterrain(t, G, o) {
  const pose = (a, b) => { const w = Math.random() * 6.283, d = a + Math.random() * (b - a); return { x: oreille.x + Math.sin(w) * d, z: oreille.z + Math.cos(w) * d }; }; if (o.combat) { goutteT = Math.max(goutteT, t + 3); pierreT = Math.max(pierreT, t + 8); return; }
  if (t > goutteT) { if (goutteT) { const p = pose(5, 22), v = (0.35 + Math.random() * 0.5) * vAmb; sfx('goutte', v, p); if (Math.random() < 0.3) setTimeout(() => sfx('goutte', v * 0.7, p), 260 + Math.random() * 500); } goutteT = t + (2.5 + Math.random() * 9) / Math.max(0.15, G.eau); }
  if (t > pierreT) { if (pierreT) sfx('eboulis', (0.35 + Math.random() * 0.4) * vAmb, pose(18, 34)); pierreT = t + 24 + Math.random() * 46; }
}
let next = 0, bar = 0, zik = null;
const drum = (t, f, d, v) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nbuf; b.type = 'highpass'; b.frequency.value = f; env(g, 0.002, d, v, t); s.connect(b).connect(g).connect(batterie); s.start(t, Math.random() * 2, d + 0.1); };
export function ambience(o) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, set = (k, v, d = 0.5) => amb[k]?.g.gain.setTargetAtTime(v, t, d); if (o.oreille) Object.assign(oreille, o.oreille);
  const raf = 0.75 + 0.25 * Math.sin(t * 0.31) + 0.18 * Math.sin(t * 0.83 + 1); const G = o.grotte; set('vent', G ? 0 : (0.16 + o.wind * 1.25) * raf); const A = G ? 0.55 + 0.25 * G.air : (o.ombre || 0) * 0.5; set('air23', A, 1.5); set('air31', A * (0.75 + 0.25 * Math.sin(t * 0.11)), 1.5); if (G) souterrain(t, G, o); set('mer', o.sea * 0.65); set('pluie', o.rain * 0.68); set('feu', o.fire * 0.8); set('oiseaux', (o.oiseaux || 0) * (1 - o.night) * (1 - o.rain) * (o.combat ? 0.12 : 0.9), 1.2); set('nuit', (o.grillons || 0) * o.night * (1 - o.rain) * (o.combat ? 0.25 : 0.9), 1.2);
  // La musique de combat prend le pas sur celle du lieu ; sous terre, de longs accords tenus
  zik ??= musicien({ ac, sortie: music, grave: low, percu: batterie, bruit: drum }); if (o.combat) { zik.combat(t, o.boss ? o.adversaire || 'gardien' : 'commun', o.force ?? 0.8); next = t + 1.5; return; }
  if (!G) { zik.region(t, o.lieu, o.night); return; }
  if (t > next) { next = t + 13 + Math.random() * 9; const c = GROTTES[G.k % GROTTES.length][bar++ % 2]; zik.fin(t); const B = zik.bus(); for (const f of c) tone(f, f * 1.0015, 9, 0.016, 'sine', B, 4.5, t + Math.random() * 1.5); if (Math.random() < 0.45) tone(c[2] * 2, c[2] * 2, 3.5, 0.011, 'sine', B, 0.02, t + 5 + Math.random() * 4); }
}
