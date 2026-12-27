// Outils de géométrie : primitives peintes et sculpture par champs de distance (SDF -> maillage lissé, prêt à animer).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function paint(g, c1, c2 = c1, jit = 0) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const p = g.attributes.position, a = new THREE.Color(c1), b = new THREE.Color(c2), col = new Float32Array(p.count * 3);
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, dy = g.boundingBox.max.y - y0 || 1, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rx = Math.round(x * 50), ry = Math.round(y * 50), rz = Math.round(z * 50);
    c.lerpColors(a, b, (y - y0) / dy); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    if (jit) p.setXYZ(i, x + (hash(rx, ry, rz) - 0.5) * jit, y + (hash(ry, rz, rx) - 0.5) * jit, z + (hash(rz, rx, ry) - 0.5) * jit);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export const merge = l => mergeGeometries(l);
export const attr = (g, name, size, vals) => { const n = g.attributes.position.count, a = new Float32Array(n * size); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = vals[k]; g.setAttribute(name, new THREE.BufferAttribute(a, size)); return g; };

// ---------------------------------------------------------------- Bruit 3D
function h3(x, y, z) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = h3(X, Y, Z), b = h3(X + 1, Y, Z), c = h3(X, Y + 1, Z), d = h3(X + 1, Y + 1, Z), e = h3(X, Y, Z + 1), f = h3(X + 1, Y, Z + 1), g = h3(X, Y + 1, Z + 1), h = h3(X + 1, Y + 1, Z + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v; return (m + (n - m) * w) * 2 - 1;
}

// ---------------------------------------------------------------- Primitives SDF
// options communes : c couleur, m [métal, rugosité, émission, couche de texture], b os, k lissage, sub soustraction
export const cap = (a, b, r1, r2, o) => ({ t: 0, ax: a[0], ay: a[1], az: a[2], bx: b[0] - a[0], by: b[1] - a[1], bz: b[2] - a[2], r1, r2: r2 ?? r1, ...o });
export const ell = (p, r, o) => prim({ t: 1, p, r, ...o });
export const box = (p, s, rd, o) => prim({ t: 2, p, r: s, rd, ...o });
function prim(o) { if (o.rot) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)).invert().elements; o.M = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]; } return o; }
export const curve = (pts, r1, r2, o) => pts.slice(1).map((p, i) => cap(pts[i], p, r1 + (r2 - r1) * i / (pts.length - 1), r1 + (r2 - r1) * (i + 1) / (pts.length - 1), o));
export const mirror = l => l.flatMap(p => { const q = { ...p, b: p.b?.replace(/L$/, 'R') }; if (p.t === 0) { q.ax = -p.ax; q.bx = -p.bx; } else { q.p = [-p.p[0], p.p[1], p.p[2]]; if (p.rot) return [p, prim({ ...q, rot: [p.rot[0], -p.rot[1], -p.rot[2]] })]; } return [p, q]; });
function dist(o, x, y, z) {
  if (o.t === 0) { const px = x - o.ax, py = y - o.ay, pz = z - o.az, l = o.bx * o.bx + o.by * o.by + o.bz * o.bz; let h = l ? (px * o.bx + py * o.by + pz * o.bz) / l : 0; h = h < 0 ? 0 : h > 1 ? 1 : h; const dx = px - o.bx * h, dy = py - o.by * h, dz = pz - o.bz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (o.r1 + (o.r2 - o.r1) * h); }
  let px = x - o.p[0], py = y - o.p[1], pz = z - o.p[2]; if (o.M) { const m = o.M, a = m[0] * px + m[1] * py + m[2] * pz, b = m[3] * px + m[4] * py + m[5] * pz; pz = m[6] * px + m[7] * py + m[8] * pz; px = a; py = b; }
  if (o.t === 1) { const r = o.r, a = px / r[0], b = py / r[1], c = pz / r[2], k0 = Math.sqrt(a * a + b * b + c * c), d = a / r[0], e = b / r[1], f = c / r[2], k1 = Math.sqrt(d * d + e * e + f * f); return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1; }
  const qx = Math.abs(px) - o.r[0] + o.rd, qy = Math.abs(py) - o.r[1] + o.rd, qz = Math.abs(pz) - o.r[2] + o.rd, mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0, mz = qz > 0 ? qz : 0; return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - o.rd;
}
export function sculpt(prims, { res = 0.025, k = 0.05, disp = null, pad = 0.12, bones = null } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const o of prims) { if (o.sub) continue; const R = o.t === 0 ? Math.max(o.r1, o.r2) : Math.max(...o.r) * (o.rot ? 1.42 : 1), pts = o.t === 0 ? [[o.ax, o.ay, o.az], [o.ax + o.bx, o.ay + o.by, o.az + o.bz]] : [o.p]; for (const p of pts) for (let q = 0; q < 3; q++) { const r = o.t && !o.rot ? o.r[q] : R; lo[q] = Math.min(lo[q], p[q] - r); hi[q] = Math.max(hi[q], p[q] + r); } }
  const n = [0, 1, 2].map(q => { lo[q] -= pad; return Math.ceil((hi[q] + pad - lo[q]) / res) + 1; }), [nx, ny, nz] = n, sy = nx, sz = nx * ny, V = new Float32Array(nx * ny * nz);
  const F = (x, y, z) => { let d = 1e9; for (const o of prims) { const e = dist(o, x, y, z), K = o.k ?? k; if (o.sub) { const h = Math.max(K - Math.abs(-e - d), 0) / K; d = Math.max(d, -e) + h * h * K * 0.25; } else { const h = Math.max(K - Math.abs(e - d), 0) / K; d = Math.min(d, e) - h * h * K * 0.25; } } return disp ? d + disp(x, y, z) : d; };
  const B = 6, act = [];
  for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
    const c = F(lo[0] + (bx + B / 2) * res, lo[1] + (by + B / 2) * res, lo[2] + (bz + B / 2) * res), on = Math.abs(c) < res * B * 1.35 + 0.02, ex = Math.min(nx, bx + B), ey = Math.min(ny, by + B), ez = Math.min(nz, bz + B); if (on) act.push([bx, by, bz]);
    for (let z = bz; z < ez; z++) for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) V[z * sz + y * sy + x] = on ? F(lo[0] + x * res, lo[1] + y * res, lo[2] + z * res) : c;
  }
  const id = new Int32Array(V.length).fill(-1), P = [], I = [];
  for (const [bx, by, bz] of act) for (let z = bz; z < Math.min(nz - 1, bz + B); z++) for (let y = by; y < Math.min(ny - 1, by + B); y++) for (let x = bx; x < Math.min(nx - 1, bx + B); x++) {
    const i = z * sz + y * sy + x; let m = 0, X = 0, Y = 0, Z = 0, c = 0; for (let q = 0; q < 8; q++) if (V[i + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz] < 0) m |= 1 << q; if (!m || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) if (!(q & e) && ((m >> q & 1) !== (m >> (q | e) & 1))) { const a = V[i + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz], r = q | e, b = V[i + (r & 1) + (r >> 1 & 1) * sy + (r >> 2) * sz], t = a / (a - b); X += (q & 1) + (e === 1 ? t : 0); Y += (q >> 1 & 1) + (e === 2 ? t : 0); Z += (q >> 2) + (e === 4 ? t : 0); c++; }
    id[i] = P.length / 3; P.push(lo[0] + (x + X / c) * res, lo[1] + (y + Y / c) * res, lo[2] + (z + Z / c) * res);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (const [bx, by, bz] of act) for (let z = Math.max(1, bz); z < Math.min(nz - 1, bz + B); z++) for (let y = Math.max(1, by); y < Math.min(ny - 1, by + B); y++) for (let x = Math.max(1, bx); x < Math.min(nx - 1, bx + B); x++) {
    const i = z * sz + y * sy + x, s = V[i] < 0; if (s !== V[i + 1] < 0) quad(id[i - sy - sz], id[i - sz], id[i], id[i - sy], s); if (s !== V[i + sy] < 0) quad(id[i - 1 - sz], id[i - 1], id[i], id[i - sz], s); if (s !== V[i + sz] < 0) quad(id[i - 1 - sy], id[i - sy], id[i], id[i - 1], s);
  }
  const N = P.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), mr = new Float32Array(N * 4), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), add = prims.filter(o => !o.sub), cl = add.map(o => new THREE.Color(o.c ?? 0x888888)), bi = bones && Object.fromEntries(bones.map((b, i) => [b[0], i])), e = res * 0.7;
  for (let i = 0; i < N; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let a = F(x + e, y, z) - F(x - e, y, z), b = F(x, y + e, z) - F(x, y - e, z), c = F(x, y, z + e) - F(x, y, z - e); const l = Math.hypot(a, b, c) || 1; nor[i * 3] = a / l; nor[i * 3 + 1] = b / l; nor[i * 3 + 2] = c / l;
    const ds = add.map(o => dist(o, x, y, z)), mn = Math.min(...ds); let W = 0, best = 0; const bw = {};
    ds.forEach((d, j) => { const w = Math.exp((mn - d) * 160), o = add[j]; if (d === mn) best = j; if (w > 0.002) { W += w; col[i * 3] += cl[j].r * w; col[i * 3 + 1] += cl[j].g * w; col[i * 3 + 2] += cl[j].b * w; const m = o.m || [0, 0.8, 0, 9]; for (let q = 0; q < 3; q++) mr[i * 4 + q] += m[q] * w; } if (bones) { const u = Math.exp((mn - d) * 32); if (u > 0.01) bw[o.b] = Math.max(bw[o.b] || 0, u); } });
    for (let q = 0; q < 3; q++) { col[i * 3 + q] /= W; mr[i * 4 + q] /= W; } mr[i * 4 + 3] = (add[best].m || [0, 0, 0, 9])[3];
    const cav = 1 - Math.min(0.55, Math.max(0, -F(x + nor[i * 3] * 0.06, y + nor[i * 3 + 1] * 0.06, z + nor[i * 3 + 2] * 0.06) + 0.06) / 0.06 * 0.6); col[i * 3] *= cav; col[i * 3 + 1] *= cav; col[i * 3 + 2] *= cav;
    if (bones) { const s = Object.entries(bw).sort((p, q) => q[1] - p[1]).slice(0, 4), t = s.reduce((p, q) => p + q[1], 0); s.forEach(([n, w], q) => { si[i * 4 + q] = bi[n] ?? 0; sw[i * 4 + q] = w / t; }); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mr', new THREE.BufferAttribute(mr, 4)); g.setAttribute('fl', new THREE.BufferAttribute(new Float32Array(N), 1));
  if (bones) { g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); } g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(I), 1) : new THREE.BufferAttribute(new Uint16Array(I), 1)); return g;
}
// Lambeaux de tissu ondulants, attachés à un os
export function strips(list, bones) {
  const bi = Object.fromEntries(bones.map((b, i) => [b[0], i]));
  return list.map(({ at, dir, len, w, c, b, bend = 0.15, m = [0, 0.95, 0, 9] }, s) => {
    const S = 9, pos = [], nor = [], col = [], mr = [], fl = [], si = [], sw = [], ix = [], C = new THREE.Color(c), tx = Math.cos(dir), tz = -Math.sin(dir), ox = Math.sin(dir), oz = Math.cos(dir);
    for (let j = 0; j <= S; j++) for (let i = 0; i < 4; i++) { const t = j / S, u = i / 3 * 2 - 1, W = w * (1 + t * 0.35) * (t > 0.6 ? 1 - (t - 0.6) * (0.9 + hash(s, i, 1)) : 1), o = bend * t + 0.03 * (1 - u * u), rag = j === S ? (hash(s, i, j) - 0.3) * 0.25 : 0; pos.push(at[0] + tx * u * W + ox * o, at[1] - len * (t - rag), at[2] + tz * u * W + oz * o); nor.push(ox + tx * u * 0.4, 0.1, oz + tz * u * 0.4); const k = 0.55 + 0.6 * (1 - t) + hash(i, s, j) * 0.2; col.push(C.r * k, C.g * k, C.b * k); mr.push(...m); fl.push(t * t); si.push(bi[b], 0, 0, 0); sw.push(1, 0, 0, 0); if (i < 3 && j < S) { const a = j * 4 + i; ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', pos, 3); f('normal', nor, 3); f('color', col, 3); f('mr', mr, 4); f('fl', fl, 1); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); f('skinWeight', sw, 4); g.setIndex(ix); return g;
  });
}
// os : [nom, parent, [x, y, z] de la position de repos]
export function rig(geo, bones, mat) {
  const m = new THREE.SkinnedMesh(geo, mat), B = {}, l = bones.map(([n, p, pos]) => { const b = new THREE.Bone(); b.name = n; b.userData.w = pos; const q = p ? B[p].userData.w : [0, 0, 0]; b.position.set(pos[0] - q[0], pos[1] - q[1], pos[2] - q[2]); b.userData.rest = b.position.clone(); (p ? B[p] : m).add(b); return B[n] = b; });
  m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(l)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return { mesh: m, bones: B };
}
