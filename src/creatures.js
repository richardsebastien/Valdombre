// Charge les modèles précalculés (assets/models.bin) et crée les créatures animables.
import * as THREE from 'three';
import bin from '../assets/models.bin';
import { DEF } from './sculpt.js';
import { rig } from './geo.js';
import { creatureMat } from './places.js';
const dv = new DataView(bin.buffer, bin.byteOffset), hl = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(bin.subarray(4, 4 + hl))), base = 4 + hl, G = {}, D = {};
const cut = (T, o, n) => new T(bin.slice(base + o, base + o + n * T.BYTES_PER_ELEMENT).buffer);
export function geometry(name) {
  if (G[name]) return G[name]; const h = head[name], g = new THREE.BufferGeometry(), n = h.n, q = cut(Uint16Array, h.o, n * 4), p = new Float32Array(n * 3), fl = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = h.lo[k] + q[i * 4 + k] / 65535 * h.sz[k]; fl[i] = q[i * 4 + 3] / 65535; }
  let o = h.o + n * 8; const B = (nm, T, norm = true) => { g.setAttribute(nm, new THREE.BufferAttribute(cut(T, o, n * 4), 4, norm)); o += n * 4; }; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('fl', new THREE.BufferAttribute(fl, 1)); B('normal', Int8Array); B('color', Uint8Array); const m = cut(Uint8Array, o, n * 4), M = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) M[i] = i % 4 === 3 ? m[i] : m[i] / 255; g.setAttribute('mr', new THREE.BufferAttribute(M, 4)); o += n * 4;
  if (h.skin) { B('skinIndex', Uint8Array, false); B('skinWeight', Uint8Array); } g.setIndex(new THREE.BufferAttribute(cut(n > 65535 ? Uint32Array : Uint16Array, o, h.i), 1)); return G[name] = g;
}
export const def = name => D[name] ??= DEF[name]();
export function spawnModel(name, o = {}) { const d = def(name), mat = creatureMat({ emis: o.emis ?? d.emis, rim: o.rim ?? d.rim, scale: d.scale ?? 2.2, skin: true, teinte: o.teinte }), r = rig(geometry(name), d.bones, mat); r.mesh.userData.lod = [geometry(name), geometry(name + '.lo')]; return { ...r, mat, u: mat.userData.u, h: d.h }; }
export function gearMesh(name, emis = 0) { const m = new THREE.Mesh(geometry(name), creatureMat({ emis, scale: name === 'main' || name === 'poing' ? 7 : 5 })); m.receiveShadow = true; m.frustumCulled = false; return m; }
