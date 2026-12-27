// Sculpte tous les modèles et les enregistre, compactés, dans assets/models.bin (npm run models).
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process';
import { DEF, GEAR, make } from '../src/sculpt.js';
const TMP = path.join(os.tmpdir(), 'valdombre-models'), file = k => path.join(TMP, k + '.bin'); fs.mkdirSync(TMP, { recursive: true });
let out = [], head = {}, off = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); out.push(b); off += b.length; };
const add = (name, q, key) => {
  const g = make(name, q), P = g.attributes.position, n = P.count, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], P.array[i]); hi[i % 3] = Math.max(hi[i % 3], P.array[i]); }
  const sz = lo.map((v, k) => hi[k] - v || 1), A = k => g.attributes[k].array, q16 = new Uint16Array(n * 4), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mr = new Uint8Array(n * 4), skin = !!g.attributes.skinIndex, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), N = A('normal'), C = A('color'), M = A('mr'), F = A('fl');
  for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { q16[i * 4 + k] = Math.round((P.array[i * 3 + k] - lo[k]) / sz[k] * 65535); nor[i * 4 + k] = Math.round(N[i * 3 + k] / l * 127); col[i * 4 + k] = Math.min(255, Math.round(C[i * 3 + k] * 255)); } col[i * 4 + 3] = 255; q16[i * 4 + 3] = Math.round(F[i] * 65535); for (let k = 0; k < 4; k++) mr[i * 4 + k] = k === 3 ? M[i * 4 + 3] : Math.round(Math.min(1, M[i * 4 + k]) * 255);
    if (skin) { const S = A('skinWeight'), I = A('skinIndex'); let r = 255; for (let k = 3; k >= 0; k--) { si[i * 4 + k] = I[i * 4 + k]; const w = k ? Math.round(S[i * 4 + k] * 255) : r; sw[i * 4 + k] = w; r -= w; } } }
  while (off % 4) put(new Uint8Array(1)); head[key] = { o: off, n, lo, sz, skin, i: g.index.count }; [q16, nor, col, mr].forEach(put); if (skin) { put(si); put(sw); } put(n > 65535 ? new Uint32Array(g.index.array) : new Uint16Array(g.index.array)); return g.index.count / 3 | 0;
};
const write = f => { let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(h.length); fs.writeFileSync(f, Buffer.concat([l, h, ...out])); };
const all = [...Object.keys(DEF), ...Object.keys(GEAR)], one = process.env.MODELE;
if (one) { const t = [add(one, 1, one)]; if (DEF[one]) t.push(add(one, 2.3, one + '.lo')); write(file(one)); console.log(one, ...t); }
else {
  const want = process.argv.slice(2), todo = all.filter(k => want.length ? want.includes(k) : true).concat(want.length ? all.filter(k => !want.includes(k) && !fs.existsSync(file(k))) : []), run = async () => { while (todo.length) { const k = todo.shift(); await new Promise((ok, no) => spawn(process.execPath, [process.argv[1]], { env: { ...process.env, MODELE: k }, stdio: 'inherit' }).on('exit', c => c ? no(new Error(k)) : ok())); } };
  await Promise.all(Array.from({ length: Math.max(2, Math.min(6, os.cpus().length >> 1)) }, run));
  for (const k of all) { const b = fs.readFileSync(file(k)), l = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + l)); while (off % 4) put(new Uint8Array(1)); for (const q in h) head[q] = { ...h[q], o: h[q].o + off }; put(new Uint8Array(b.subarray(4 + l))); }
  write('assets/models.bin'); console.log((fs.statSync('assets/models.bin').size / 1e6).toFixed(1) + ' Mo');
}
