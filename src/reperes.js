// Mini-carte tournante et repères : un point posé sur la carte ou visé dans le monde, suivi par un faisceau, la boussole et une balise à l'écran.
import * as THREE from 'three';
import { carteDe, HALF, NOC, MER, SENTIERS, SENTIERS2, VILLAGES, height, clamp } from './world.js';
import { solidsNear, insideSolid, beamMat } from './places.js';
import { soft } from './gfx.js';
import { ICON, $ } from './ui.js';
import { sfx } from './audio.js';
const { sin, cos, PI, hypot, min, max, round } = Math, PORTEE = [130, 280, 0], css = c => '#' + c.toString(16).padStart(6, '0'), texte = d => d < 1000 ? `${round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
export class Reperes {
  constructor(G) {
    this.G = G; this.l = new Map(); this.t = 0; this.tb = 0; this.c = $('mini'); this.x = this.c.getContext('2d'); this.box = $('reperes'); this.v = new THREE.Vector3(); this.geo = new THREE.CylinderGeometry(1, 0.7, 1, 18, 1, true).translate(0, 0.5, 0);
    this.voile = document.createElement('canvas'); this.voile.width = this.voile.height = 64; const p = this.trace = new Path2D(); for (const l of [...SENTIERS, ...SENTIERS2]) for (let i = 0; i < l.length; i += 2) p[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]);
  }
  get mode() { return clamp(+this.G.opt.mini || 0, 0, 2); }
  basculer() { this.G.opt.mini = (this.mode + 1) % 3; this.G.garder(); sfx('ui'); this.tb = 0; this.c.hidden = !PORTEE[this.mode]; return ['Mini-carte : vue proche', 'Mini-carte : vue large', 'Mini-carte masquée'][this.mode]; }
  // ---- Repères : un par joueur
  poser(id, x, y, z, nom, coul) {
    this.oter(id); const m = new THREE.Mesh(this.geo, beamMat(new THREE.Color(coul).multiplyScalar(1.7), 1)); m.position.set(x, y - 1, z); m.frustumCulled = false; m.userData.toujours = true; soft(m, 4); this.G.scene.add(m); const e = document.createElement('div'); e.className = 'rep'; e.style.setProperty('--c', css(coul)); const i = document.createElement('i'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = nom || ''; e.append(i, b, s); this.box.append(e); this.l.set(id, { id, x, y, z, nom, coul, m, e, s, i });
  }
  oter(id) { const r = this.l.get(id); if (!r) return false; this.G.scene.remove(r.m); r.m.material.dispose(); r.e.remove(); this.l.delete(id); return true; }
  // Les repères posés sous terre ne valent plus rien une fois l'étage quitté
  oublier(tous) { const id = this.G.moi(); for (const [k, r] of [...this.l]) if (r.x > 4000 && (tous || k === id)) { this.oter(k); if (k === id) this.G.diffuser(null); } }
  vider() { for (const id of [...this.l.keys()]) this.oter(id); }
  // Le joueur marque un point : accroché à l'élément nommé le plus proche, ou effacé s'il y est déjà
  marquer(x, z, rayon, y) {
    const G = this.G, id = G.moi(), a = this.l.get(id); if (a && hypot(a.x - x, a.z - z) < max(rayon, 3)) { this.oter(id); G.diffuser(null); sfx('ui'); return null; }
    let b = null, m = rayon; for (const e of G.elements()) { const d = hypot(e.x - x, e.z - z); if (d < m) { m = d; b = e; } } if (b) { x = b.x; z = b.z; y = undefined; } y ??= height(x, z); if (y < 0) y = 0; const nom = b?.nom || 'Repère'; this.poser(id, x, y, z, nom, G.couleur(id)); G.diffuser({ x, y, z, nom }); sfx('tick'); return nom;
  }
  // Marque l'endroit visé, jusqu'à 2 km
  viser() {
    const c = this.G.camera.position, d = this.G.camera.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3(), loin = c.x > 4000 ? 90 : 2000; for (let t = 1.5; t < loin; t += max(0.4, t * 0.008)) { p.copy(c).addScaledVector(d, t); if (abs2(p.x, p.z) && c.x < 4000) break; if (p.y < max(height(p.x, p.z), 0) || solidsNear(p.x, p.z).some(o => insideSolid(o, p.x, p.y, p.z))) return this.marquer(p.x, p.z, 7 + t * 0.025, p.y); }
    // vers le ciel : on retient l'élément nommé le plus proche de l'axe
    let b = null, m = 0.09; for (const e of this.G.elements()) { const x = e.x - c.x, z = e.z - c.z, l = hypot(x, z), h = hypot(d.x, d.z); if (l < 30 || h < 0.2) continue; const a = Math.acos(clamp((x * d.x + z * d.z) / l / h, -1, 1)); if (a < m) { m = a; b = e; } } return b ? this.marquer(b.x, b.z, 4) : false;
  }
  marques() { const bas = this.G.joueur.pos.x > 4000; return [...this.l.values()].filter(r => r.x > 4000 === bas).map(r => ({ t: 'repere', x: r.x, z: r.z, c: css(r.coul), nom: r.nom })); }
  // ---- À chaque image
  tick(dt, joue) {
    const G = this.G, P = G.joueur, p = P.pos, cam = G.camera, W = innerWidth, H = innerHeight, bas = p.x > 4000; this.t += dt; this.box.hidden = !joue;
    for (const r of this.l.values()) {
      const d = hypot(r.x - p.x, r.z - p.z), ici = r.x > 4000 === bas; r.m.visible = ici && joue; r.e.hidden = !ici; if (!ici) continue; if (r.id === G.moi() && d < 5 && Math.abs(p.y - r.y) < 14) { this.oter(r.id); G.diffuser(null); sfx('tick'); G.ui.toast(r.nom === 'Repère' ? 'Repère atteint' : `${r.nom} : vous y êtes`); continue; }
      const e = clamp(d / 105, 0.5, 26); r.m.scale.set(e, bas ? 7 : 420 + d * 0.25, e); r.m.material.uniforms.a.value = clamp((d - 6) / 40, 0.12, 1) * 2.2 * (0.9 + 0.1 * sin(this.t * 2.4));
      const v = this.v.set(r.x, r.y + 2.6 + min(6, d * 0.01), r.z).project(cam), dos = v.z > 1; let x = v.x * (dos ? -1 : 1), y = v.y * (dos ? -1 : 1); const mx = 1 - 74 / W * 2, my = 1 - 96 / H * 2, k = max(Math.abs(x) / mx, Math.abs(y) / my), bord = dos || k > 1; if (bord) { const q = 1 / max(k, 1e-3); x *= q; y *= q; } r.e.style.transform = `translate(${((x * 0.5 + 0.5) * W).toFixed(1)}px,${((0.5 - y * 0.5) * H).toFixed(1)}px) translate(-50%,-50%)`; if (r.bord !== bord) r.e.classList.toggle('bord', r.bord = bord); if (bord) r.i.style.transform = `rotate(${Math.atan2(-y * H, x * W) + PI / 2}rad)`; else if (r.i.style.transform) r.i.style.transform = ''; const t = texte(d); if (r.txt !== t) r.s.textContent = r.txt = t;
    }
    if (!joue || !PORTEE[this.mode] || (this.tb -= dt) > 0) return; this.tb = 0.045; this.dessiner(p, P.yaw, bas);
  }
  dessiner(p, yaw, bas) {
    const c = this.x, N = this.c.width, R = N / 2, m = bas ? 46 + this.mode * 34 : PORTEE[this.mode], k = R / m, G = this.G; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N); c.save(); c.beginPath(); c.arc(R, R, R - 3, 0, 7); c.clip(); c.fillStyle = bas ? '#12141a' : '#1d3a46'; c.fillRect(0, 0, N, N); c.translate(R, R); c.rotate(yaw); c.scale(k, k); c.translate(-p.x, -p.z);
    if (bas) this.plan(c, G.faille);
    else { // fond peint de l'île, sentiers, puis brume sur les terres inconnues
      const M = carteDe(p.z), H = M.half, X0 = M.x - H, Z0 = M.z - H, S = M.canvas.width / (H * 2), r = m * 1.45, a = clamp(p.x - r, X0, X0 + H * 2), b = clamp(p.z - r, Z0, Z0 + H * 2), w = clamp(p.x + r, X0, X0 + H * 2) - a, h = clamp(p.z + r, Z0, Z0 + H * 2) - b; if (w > 1 && h > 1) c.drawImage(M.canvas, (a - X0) * S, (b - Z0) * S, w * S, h * S, a, b, w, h); c.lineWidth = 3.2; c.lineJoin = 'round'; c.strokeStyle = 'rgba(226,190,132,.75)'; c.stroke(this.trace); this.brume(); const g = 64 / (H * 2); if (w > 1 && h > 1) c.drawImage(this.voile, (a - X0) * g, (b - Z0) * g, w * g, h * g, a, b, w, h); for (const v of VILLAGES) { c.beginPath(); c.arc(v.x, v.z, 28, 0, 7); c.lineWidth = 1.5; c.strokeStyle = '#ffffff40'; c.stroke(); }
    }
    c.restore(); const A = cos(yaw), B = sin(yaw), pt = o => { const x = (o.x - p.x) * k, z = (o.z - p.z) * k; return [x * A - z * B, x * B + z * A]; }; for (const o of G.marques()) { let [x, z] = pt(o), d = hypot(x, z); const l = R - 15; if (d > l) { if (!o.bord && o.t !== 'repere') continue; x *= l / d; z *= l / d; } ICON(c, o.t, R + x, R + z, o.t === 'dot' ? 8 : o.t === 'repere' ? 13 : 11, o.c, o.t === 'repere'); }
    c.beginPath(); c.moveTo(R, R - 12); c.lineTo(R + 8, R + 9); c.lineTo(R, R + 4); c.lineTo(R - 8, R + 9); c.closePath(); c.lineWidth = 4; c.strokeStyle = '#10181c'; c.stroke(); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(R, R, R - 3, 0, 7); c.lineWidth = 5; c.strokeStyle = 'rgba(16,24,28,.85)'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#f3ead799'; c.stroke();
    if (!bas) { const x = R + sin(yaw) * (R - 13), z = R - cos(yaw) * (R - 13); c.beginPath(); c.arc(x, z, 11, 0, 7); c.fillStyle = '#10181c'; c.fill(); c.font = '700 15px "Segoe UI",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f3ead7'; c.fillText('N', x, z + 1); c.textBaseline = 'alphabetic'; }
  }
  brume() { if ((this.tv = (this.tv ?? 0) - 0.045) > 0) return; this.tv = 0.8; const s = this.G.vu(), x = this.voile.getContext('2d'), im = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) im.data.set([22, 30, 34, s[i] ? 0 : 225], i * 4); x.putImageData(im, 0, 0); }
  plan(c, F) { if (!F.E) return; const { S, C } = F.E.L; c.lineWidth = 5.2; c.strokeStyle = '#4a525a'; for (const q of C) if (S[q.a].vu || S[q.b].vu) { c.beginPath(); c.moveTo(q.x0, q.z0); c.lineTo(q.x1, q.z1); c.stroke(); } for (const s of S) { if (!s.vu && !C.some(q => q.a === s.k && S[q.b].vu || q.b === s.k && S[q.a].vu)) continue; const { hx, hz, ch } = s; c.beginPath(); [[hx, -hz + ch], [hx, hz - ch], [hx - ch, hz], [-hx + ch, hz], [-hx, hz - ch], [-hx, -hz + ch], [-hx + ch, -hz], [hx - ch, -hz]].forEach(([u, v], i) => c[i ? 'lineTo' : 'moveTo'](s.x + u, s.z + v)); c.closePath(); c.fillStyle = !s.vu ? '#2a3036' : s.etat === 1 ? '#7a2e2e' : s.etat === 0 ? '#5a4040' : '#5a646e'; c.fill(); c.lineWidth = 0.5; c.strokeStyle = '#aab4bb'; c.stroke(); if (s.vu) for (const [x, z, r] of s.pil || []) { c.beginPath(); c.arc(x, z, r, 0, 7); c.fillStyle = '#22272c'; c.fill(); } } }
}
const abs2 = (x, z) => z < MER ? (x - NOC.x) ** 2 + (z - NOC.z) ** 2 > (NOC.half * 1.2) ** 2 : x * x + z * z > (HALF * 1.1) ** 2;
