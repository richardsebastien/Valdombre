// Musique : un thème par région, avec ses accords, sa mélodie et son instrument ; un thème de combat par grand adversaire.
// Tout est joué par le jeu. Les mélodies sont écrites, puis respirent : silences, reprises variées, nuance selon l'heure.
const N = m => 440 * 2 ** ((m - 69) / 12); // note MIDI en hertz
// a : quatre accords (notes MIDI) ; g : gamme de la mélodie ; m : phrases [degré, durée en temps] ; i : instrument ; b : battements par minute ; r : part de silence entre deux phrases
export const THEMES = {
  foret: { a: [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]], g: [69, 71, 72, 74, 76, 79, 81], m: [[[4, 1.5], [3, 0.5], [2, 1], [0, 2], [2, 1], [3, 1], [1, 3]], [[4, 1], [5, 1], [4, 1], [2, 1.5], [3, 0.5], [0, 3]]], i: 'flute', b: 66, r: 0.45 },
  desert: { a: [[38, 50, 57, 62], [39, 51, 58, 63], [38, 50, 57, 65], [36, 48, 55, 63]], g: [62, 63, 66, 67, 69, 70, 74], m: [[[4, 1], [5, 0.5], [4, 0.5], [3, 1], [2, 1.5], [1, 0.5], [0, 3]], [[0, 0.5], [1, 0.5], [2, 1], [3, 0.5], [2, 0.5], [1, 1], [0, 3]]], i: 'corde', b: 72, r: 0.5 },
  neige: { a: [[40, 59, 64, 71], [36, 60, 64, 67], [43, 59, 62, 69], [38, 57, 62, 66]], g: [76, 78, 79, 83, 86, 88, 91], m: [[[3, 1], [2, 1], [0, 2], [4, 1], [3, 3]], [[5, 1.5], [3, 1.5], [2, 1], [1, 1], [0, 3]]], i: 'cloche', b: 56, r: 0.55 },
  automne: { a: [[43, 55, 58, 62], [39, 55, 58, 63], [46, 53, 58, 62], [41, 53, 57, 60]], g: [67, 69, 70, 72, 74, 77, 79], m: [[[4, 1], [3, 0.5], [2, 0.5], [3, 1], [1, 1], [0, 1], [2, 3]], [[0, 0.5], [2, 0.5], [4, 1], [6, 1.5], [5, 0.5], [4, 3]]], i: 'harpe', b: 76, r: 0.4 },
  prairie: { a: [[41, 53, 57, 60], [48, 55, 60, 64], [38, 53, 57, 62], [43, 55, 59, 62]], g: [65, 67, 69, 72, 74, 77, 79], m: [[[2, 1], [3, 1], [4, 1.5], [3, 0.5], [2, 1], [1, 1], [0, 2]], [[4, 0.5], [5, 0.5], [4, 1], [3, 1], [2, 0.5], [3, 0.5], [1, 3]]], i: 'harpe', b: 84, r: 0.35 },
  mont: { a: [[38, 50, 57, 65], [34, 50, 58, 62], [41, 53, 60, 65], [36, 52, 60, 67]], g: [62, 65, 67, 69, 72, 74, 77], m: [[[0, 2], [3, 2], [4, 1], [3, 1], [1, 4]], [[5, 2], [4, 1], [3, 1], [2, 2], [0, 4]]], i: 'cor', b: 58, r: 0.55 },
  marais: { a: [[38, 50, 53, 57], [37, 49, 52, 58], [36, 48, 55, 58], [41, 48, 53, 56]], g: [62, 64, 65, 69, 70, 73, 74], m: [[[3, 1.5], [4, 0.5], [3, 1], [1, 1], [2, 3]], [[0, 1], [2, 1], [3, 2], [5, 1], [3, 3]]], i: 'choeur', b: 52, r: 0.55 },
  cendre: { a: [[36, 48, 51, 55], [34, 46, 53, 58], [32, 48, 51, 56], [31, 47, 50, 55]], g: [60, 62, 63, 67, 68, 71, 72], m: [[[0, 1], [0, 0.5], [2, 1.5], [1, 1], [0, 3]], [[4, 1.5], [3, 0.5], [2, 1], [1, 1], [0, 4]]], i: 'cor', b: 60, r: 0.5 },
  sylve: { a: [[45, 57, 61, 68], [42, 54, 61, 64], [38, 57, 61, 66], [40, 56, 59, 66]], g: [73, 76, 78, 80, 83, 85, 88], m: [[[0, 0.5], [2, 0.5], [4, 0.5], [5, 1.5], [3, 1], [2, 2]], [[6, 0.5], [5, 0.5], [3, 1], [4, 0.5], [2, 0.5], [0, 3]]], i: 'cloche', b: 88, r: 0.4 },
  lagon: { a: [[40, 52, 59, 67], [36, 52, 60, 67], [35, 54, 59, 66], [33, 52, 57, 64]], g: [64, 66, 67, 71, 74, 76, 79], m: [[[3, 2], [2, 1], [1, 1], [0, 3]], [[5, 1.5], [4, 0.5], [3, 1], [2, 2], [3, 3]]], i: 'choeur', b: 54, r: 0.5 },
  bourg: { a: [[48, 55, 60, 64], [45, 57, 60, 64], [41, 53, 60, 65], [43, 55, 59, 65]], g: [72, 74, 76, 79, 81, 84, 86], m: [[[2, 0.5], [3, 0.5], [4, 1], [3, 0.5], [2, 0.5], [1, 1], [0, 1], [2, 2]], [[4, 0.5], [3, 0.5], [2, 0.5], [3, 0.5], [1, 1], [2, 0.5], [1, 0.5], [0, 2]]], i: 'harpe', b: 96, r: 0.3 },
};
// Combats : bpm, note de base, basse (demi-tons, huit pas), mélodie de tête (seize pas, null = silence), grosse caisse et caisse claire (pas sur seize)
const A = null;
export const COMBATS = {
  commun: { b: 126, n: 33, s: [0, 0, 3, 0, 5, 0, 3, -2], k: [0, 6, 8], c: [4, 12], ac: [0, 3, 7, 12] },
  gardien: { b: 148, n: 28, s: [0, 0, 3, 0, 5, 0, 3, -2], k: [0, 6, 8, 11], c: [4, 12], ac: [0, 3, 6, 12], t: [12, A, A, 15, A, A, 14, A, 12, A, 11, A, 7, A, A, A], o: 'square' },
  colosse: { b: 96, n: 26, s: [0, 0, 0, -2, 0, 0, 1, -2], k: [0, 3, 8, 10], c: [4, 12], ac: [0, 7, 12, 15], t: [19, A, A, A, 18, A, A, A, 15, A, A, A, 12, A, 14, A], o: 'sawtooth' },
  morgane: { b: 112, n: 30, s: [0, 0, 7, 5, 3, 3, 2, -2], k: [0, 6, 9], c: [4, 12, 14], ac: [0, 3, 7, 14], t: [12, A, 14, A, 15, A, A, 19, A, A, 15, A, 14, A, 10, A], o: 'triangle' },
  crapaud: { b: 132, n: 31, s: [0, A, 6, 0, A, 5, 6, 3], k: [0, 3, 6, 10], c: [4, 12], ac: [0, 3, 6, 10], t: [A, 12, A, 13, A, A, 12, A, A, 7, A, 6, A, A, 3, A], o: 'square' },
  fondeur: { b: 104, n: 24, s: [0, 0, 0, 0, 1, 1, 0, -1], k: [0, 2, 8, 10], c: [4, 6, 12, 14], ac: [0, 7, 12, 13], t: [12, A, A, A, 13, A, A, A, 12, A, A, A, 8, A, 7, A], o: 'sawtooth', m: 1 },
  mere: { b: 138, n: 32, s: [0, 3, 7, 3, 1, 4, 8, 4], k: [0, 7, 8], c: [4, 12], ac: [0, 3, 8, 12], t: [15, A, 12, A, 16, A, 13, A, 15, A, 12, A, 11, A, 8, A], o: 'triangle' },
  forgeronne: { b: 116, n: 26, s: [0, A, 0, 0, 3, A, 1, 0], k: [0, 4, 8, 12], c: [2, 6, 10, 14], ac: [0, 3, 7, 13], t: [12, A, A, 12, A, A, 15, A, 13, A, A, 13, A, 10, A, A], o: 'sawtooth', m: 1 },
  noctuelle: { b: 152, n: 33, s: [0, 7, 3, 7, 0, 8, 3, 8], k: [0, 6, 12], c: [4, 10], ac: [0, 3, 10, 14], t: [19, A, 22, A, 20, A, 19, A, 15, A, 19, A, 14, A, A, A], o: 'triangle', h: 1 },
  reine: { b: 144, n: 28, s: [0, 0, 7, 7, 8, 8, 5, 3], k: [0, 6, 8, 14], c: [4, 12], ac: [0, 3, 7, 12], t: [19, A, A, 20, A, A, 19, A, 15, A, A, 14, A, 12, A, A], o: 'square', h: 1 },
};
// I : { ac, sortie, grave, percu, bruit(t, f, d, v) } — fabrique les voix à partir du graphe sonore de audio.js
export function musicien(I) {
  const { ac } = I; let phrase = null, so = I.sortie, gr = I.grave, suite = 0, tm = '', mes = 0, rep = 0, pas = 0, bt = 0;
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const osc = (f, t, a, d, v, type = 'sine', out = I.sortie, det = 0, f1 = f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, d, v); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + 0.05); return o; };
  const vib = (o, t, d, p = 14, v = 5.2) => { const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = v; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + 0.5); l.connect(g).connect(o.detune); l.start(t); l.stop(t + d); };
  // Chaque phrase a sa propre sortie : on peut la faire taire d'un coup quand un combat éclate ou que l'on change de lieu
  const ouvrir = () => { const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; g.connect(I.sortie); f.connect(g); so = g; gr = f; phrase = g; return g; }, taire = (t, d = 0.35) => { if (phrase) phrase.gain.setTargetAtTime(0, t, d); phrase = null; };
  const JEU = {
    flute: (f, t, d, v) => { vib(osc(f, t, 0.09, d * 0.95 + 0.25, v * 1.2, 'sine', so), t, d + 0.5, 11); osc(f * 2, t, 0.06, d * 0.6, v * 0.18, 'sine', so); }, harpe: (f, t, d, v) => { osc(f, t, 0.006, 1.5, v * 1.2, 'triangle', so); osc(f * 2, t, 0.004, 0.6, v * 0.35, 'sine', so); osc(f * 3.01, t, 0.003, 0.22, v * 0.13, 'sine', so); }, cloche: (f, t, d, v) => { osc(f, t, 0.006, 2.8, v * 0.8, 'sine', so); osc(f * 2.76, t, 0.004, 1.1, v * 0.2, 'sine', so); osc(f * 5.4, t, 0.003, 0.4, v * 0.07, 'sine', so); },
    corde: (f, t, d, v) => { osc(f, t, 0.012, 0.9 + d * 0.4, v * 0.42, 'sawtooth', gr, 0, f * 0.996); osc(f * 2, t, 0.008, 0.4, v * 0.18, 'triangle', so); }, cor: (f, t, d, v) => { for (const q of [-5, 5]) vib(osc(f / 2, t, 0.22, d + 0.5, v * 0.55, 'triangle', so, q), t, d + 0.8, 5, 4.4); osc(f / 2, t, 0.3, d + 0.3, v * 0.2, 'sawtooth', gr); }, choeur: (f, t, d, v) => { for (const q of [-9, 0, 8]) vib(osc(f / (q ? 1 : 2), t, 0.45, d + 0.9, v * 0.42, q ? 'sine' : 'triangle', so, q), t, d + 1.3, 9, 4.8); },
  };
  return {
    // Promenade : à appeler souvent, programme une phrase à l'avance
    region(t, k, nuit) {
      const T = THEMES[k] || THEMES.prairie; if (k !== tm) { if (tm) taire(t, 0.7); tm = k; mes = 0; suite = t + 2; } if (t < suite - 0.6) return; const q = 60 / T.b, d0 = Math.max(t + 0.1, suite), v = 0.032 * (nuit > 0.5 ? 0.8 : 1), P = T.m[(mes >> 1) % T.m.length], sortie = ouvrir(), L = P.reduce((a, n) => a + n[1], 0), temps = Math.max(8, Math.ceil(L / 4) * 4);
      for (let i = 0; i < temps / 4; i++) { const c = T.a[(mes + i) % 4], D = q * 4; for (const [j, n] of c.entries()) osc(N(n), d0 + i * D, D * 0.32, D * 1.05, j ? v * 0.62 : v * 0.8, j ? 'triangle' : 'sine', sortie); }
      if (Math.random() > T.r) { const oct = nuit > 0.5 && T.g[0] > 66 ? -12 : 0, f = JEU[T.i]; let u = d0 + (Math.random() < 0.3 ? q : 0); for (const [i, [g, n]] of P.entries()) { let deg = mes % 4 > 1 && i === P.length - 2 && Math.random() < 0.6 ? Math.min(6, g + 1) : g; { const c = T.a[(mes + Math.floor((u - d0) / q / 4 + 0.01)) % 4], frotte = d => T.g[d] === undefined || c.some(y => [1, 11].includes((T.g[d] - y + 120) % 12)); if (n >= 1 && frotte(deg)) deg = [deg - 1, deg + 1, deg - 2, deg + 2].find(d => d >= 0 && !frotte(d)) ?? deg; } /* une note tenue ne frotte jamais contre l'accord */ f(N(T.g[deg] + oct), u, n * q, v * (i ? 1 : 1.15)); u += n * q; } }
      mes++; suite = d0 + temps * q + (Math.random() < 0.22 ? q * 6 : 0);
    },
    // Combat : seize pas par mesure, joués juste avant l'heure
    combat(t, nom, F) {
      taire(t);       const C = COMBATS[nom] || COMBATS.commun, b0 = COMBATS.commun; suite = t + 2.5; if (bt < t - 0.5 || nom !== rep) { bt = Math.max(bt, t + 0.05); if (bt < t) bt = t + 0.05; pas = nom === rep ? pas : 0; rep = nom; } const q = 60 / C.b / 2, f0 = N(C.n), v = F;
      while (bt < t + 0.13) { const i = pas % 16, B = bt, m = pas >> 4; if ((C.k || b0.k).includes(i)) osc(92, B, 0.003, 0.24, 0.5 * v, 'sine', I.percu, 0, 38); if ((C.c || b0.c).includes(i)) { I.bruit(B, 1700, 0.16, 0.24 * v); osc(180, B, 0.003, 0.12, 0.2 * v, 'triangle', I.percu, 0, 95); } if (i % 2) I.bruit(B, 7000, 0.04, 0.05 * v); if (C.m && i % 4 === 2) { osc(1240, B, 0.002, 0.3, 0.05 * v, 'square', I.grave); osc(2150, B, 0.002, 0.16, 0.05 * v, 'sine', I.percu); } if (i > 12 && m % 2) osc(150 - i * 4, B, 0.003, 0.14, 0.24 * v, 'sine', I.percu, 0, 70);
        const s = C.s[(pas >> 1) % 8]; if (s !== null && (i % 2 === 0 || nom !== 'commun')) osc(f0 * 2 ** (s / 12), B, 0.008, q * 0.85, 0.12 * v, 'sawtooth', I.grave); if (i === 0) for (const k of C.ac) { const f = f0 * 4 * 2 ** ((k + [0, -2, 3, -4][m % 4]) / 12); osc(f, B, 0.35, q * 14, 0.034 * v, 'sawtooth', I.grave, 0, f * 1.004); osc(f, B, 0.4, q * 14, 0.026 * v, 'sawtooth', I.grave, 9); if (C.h) for (const e of [-8, 7]) osc(f * 2, B, 0.6, q * 13, 0.012 * v, 'sine', I.sortie, e); }
        const n = C.t?.[i]; if (n !== null && n !== undefined && m % 4 !== 3) { const f = f0 * 4 * 2 ** ((n + [0, -2, 3, -4][m % 4]) / 12); osc(f * 2, B, 0.01, q * 1.8, 0.042 * v, C.o || 'square', I.grave); osc(f * 2, B, 0.02, q * 2.2, 0.018 * v, 'sine', I.sortie, 6); } pas++; bt += q; }
    },
    fin(t) { taire(t); suite = Math.max(suite, t + 3); },
    silence(t) { taire(t, 0.25); suite = t + 1.5; },
    bus() { return ouvrir(); },
  };
}
