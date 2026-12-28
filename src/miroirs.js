// Miroirs : guider chaque rayon jusqu'à son œil d'ambre. Grille de 7 cases, bords compris ; e : émetteur [a, b, da, db], c : cible, m : miroirs [a, b, sens], x : blocs
export const PLANS = [
  { e: [[-3, -1, 1, 0]], c: [[-1, 3]], m: [[1, -1, 0], [1, 2, 2], [-1, 2, 0], [-1, 0, 1]], x: [] },
  { e: [[-3, 2, 1, 0]], c: [[3, -2]], m: [[-1, 2, 0], [-1, -1, 2], [1, -1, 0], [1, 1, 2], [2, 1, 1], [2, -2, 0]], x: [[0, 2], [0, 1], [2, 2]] },
  { e: [[-3, 1, 1, 0], [0, -3, 0, 1]], c: [[3, -1], [-2, 3]], m: [[-1, 1, 0], [-1, -1, 2], [0, -2, 0], [-2, -2, 1], [2, -1, 1], [1, 1, 0]], x: [[1, -2], [0, 1], [1, 0]] },
];
export const PASM = 3.1, NORM = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071]];
export function rayons(P, o) { // suit chaque rayon ; renvoie les segments et les cibles atteintes
  const seg = [], vus = new Set(); for (const [a0, b0, u0, v0] of P.e) { let a = a0, b = b0, u = u0, v = v0, l = [[a, b]]; for (let k = 0; k < 40; k++) { a += u; b += v; const c = P.c.findIndex(q => q[0] === a && q[1] === b); if (c >= 0) { vus.add(c); l.push([a, b]); break; } if (P.x.some(q => q[0] === a && q[1] === b)) { l.push([a - u * 0.35, b - v * 0.35]); break; } if (Math.abs(a) > 3 || Math.abs(b) > 3) { l.push([a + u, b + v]); break; } const i = P.m.findIndex(q => q[0] === a && q[1] === b); if (i < 0) continue; const [nx, nz] = NORM[o[i]], d = u * nx + v * nz; if (Math.abs(d) < 0.01) continue; l.push([a, b]); u = Math.round(u - 2 * d * nx); v = Math.round(v - 2 * d * nz); } seg.push(l); } return { seg, vus };
}
export function solution(P) { const n = P.m.length; for (let k = 0; k < 4 ** n; k++) { const o = Array.from({ length: n }, (_, i) => k >> 2 * i & 3); if (rayons(P, o).vus.size === P.c.length) return o; } return null; }
