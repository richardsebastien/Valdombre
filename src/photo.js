// Mode photo : caméra libre autour du joueur, heure, lumière et filtre au choix, image enregistrée sans l'interface.
import { height, clamp, lerp } from './world.js';
import { Allie, F } from './allies.js';
import { sfx } from './audio.js';
import { $, el } from './ui.js';
const { sin, cos, max, hypot } = Math;
const FILTRES = [['Aucun', ''], ['Chaud', 'sepia(.28) saturate(1.25) hue-rotate(-8deg)'], ['Froid', 'saturate(.9) hue-rotate(12deg) brightness(1.03)'], ['Vif', 'saturate(1.5) contrast(1.08)'], ['Doux', 'saturate(.8) contrast(.9) brightness(1.06)'], ['Noir et blanc', 'grayscale(1) contrast(1.15)'], ['Encre', 'grayscale(1) contrast(1.9) brightness(1.1)']], POSES = ['Naturelle', 'En garde', 'Arc bandé', 'Invisible'];
export class Photo {
  constructor(G) { this.G = G; this.on = false; this.K = {}; } // G : { scene, camera, joueur, pipe, heure, etat(), dedans() }
  entrer() {
    const G = this.G, P = G.joueur, c = G.camera; this.on = true; this.K = {}; this.h = null; this.exp = 1; this.fil = 0; this.pose = 0; this.masque = false; this.yaw = P.yaw; this.pitch = P.pitch; this.fov = c.fov; this.roll = 0; this.org = P.pos.clone(); this.org.y += 1.2; this.p = c.position.clone(); this.v = [0, 0, 0]; this.tend = 0;
    if (!this.h0) { this.h0 = new Allie(0, '', G.scene, P.wing); this.h0.coul = 0xffb35c; } this.h0.recu = 0; this.poser(); this.p.x += sin(P.yaw) * 3.4 + cos(P.yaw) * 1.1; this.p.z += cos(P.yaw) * 3.4 - sin(P.yaw) * 1.1; this.p.y += 0.25; $('photo').hidden = false; this.dire(''); this.afficher(); sfx('ui');
  }
  sortir() { if (!this.on) return; this.on = false; this.h0.m.visible = this.h0.ligne.visible = false; if (this.h0.cerf) this.h0.cerf.mesh.visible = false; if (this.G.monture && this.G.joueur.selle) this.G.monture().m.visible = true; this.h0.pos.y = -900; $('gl').style.filter = ''; $('photo').hidden = true; }
  poser() { const e = this.G.etat(), q = this.pose, S = e[5] & (F.selle | F.lampe); if (q === 1) { e[5] = F.sol | F.garde | S; if (!e[6]) e[6] = this.G.joueur.gear.own[1] ? 1 : 0; } else if (q === 2) { e[5] = F.sol | F.bande | S; e[6] = 0; e[7] = 1; } this.h0.vers.set(e[0], e[1], e[2]); this.h0.pos.copy(this.h0.vers); this.h0.vel.set(0, 0, 0); this.h0.etat(e); this.h0.yaw = e[3]; this.h0.k = 1; this.h0.de.copy(this.h0.vers); for (let i = 0; i < 30; i++) this.h0.update(0.03, this.G.camera); this.h0.vel.set(0, 0, 0); }
  look(dx, dy) { const s = 0.0021 * this.G.joueur.sens * this.fov / 75; this.yaw -= dx * s; this.pitch = clamp(this.pitch - dy * s, -1.54, 1.54); }
  zoom(d) { this.fov = clamp(this.fov * (1 + d * 0.07), 12, 110); this.afficher(); }
  heure(d) { this.h = ((this.h ?? this.G.heure()) + d + 24) % 24; this.afficher(); }
  lumiere(d) { this.exp = clamp(this.exp + d, 0.5, 1.8); this.style(); this.afficher(); }
  filtre(d = 1) { this.fil = (this.fil + d + FILTRES.length) % FILTRES.length; this.style(); this.afficher(); }
  css() { return `${FILTRES[this.fil][1]}${this.exp !== 1 ? ` brightness(${this.exp.toFixed(2)})` : ''}`.trim(); }
  style() { $('gl').style.filter = this.css(); }
  suivante() { this.pose = (this.pose + 1) % POSES.length; this.poser(); this.afficher(); }
  // Clavier ; renvoie vrai pour quitter
  touche(code, a) {
    if (code === 'Escape' || a === 'photo') return true; if (code === 'Enter' || a === 'attaquer') this.prendre(); else if (['avant', 'arriere', 'gauche', 'droite', 'sauter', 'esquiver', 'courir'].includes(a)) this.K[a] = true; else if (code === 'ArrowLeft') this.heure(-0.25); else if (code === 'ArrowRight') this.heure(0.25); else if (code === 'ArrowUp') this.lumiere(0.05); else if (code === 'ArrowDown') this.lumiere(-0.05); else if (a === 'lampe') this.filtre(); else if (a === 'agir') this.suivante(); else if (code === 'KeyH') { this.masque = !this.masque; this.afficher(); } return false;
  }
  // Manette : sticks pour se déplacer et viser, gâchettes pour monter et descendre
  pad(dt, L, R, neuf, b) {
    this.ax = [L[0], -L[1], (b[7] ? 1 : 0) - (b[6] ? 1 : 0)]; if (R[2]) { const s = this.G.joueur.sens; this.look(R[0] * dt * 900 / s, R[1] * dt * 700 / s); } /* la sensibilité de la souris ne ralentit pas le stick */ if (b[4]) this.fov = clamp(this.fov + dt * 40, 12, 110); if (b[5]) this.fov = clamp(this.fov - dt * 40, 12, 110); if (neuf(14)) this.heure(-0.5); if (neuf(15)) this.heure(0.5); if (neuf(12)) this.lumiere(0.05); if (neuf(13)) this.lumiere(-0.05); if (neuf(3)) this.filtre(); if (neuf(2)) this.suivante(); if (neuf(0)) this.prendre(); if (neuf(8)) { this.masque = !this.masque; this.afficher(); } return neuf(1) || neuf(9);
  }
  tick(dt) {
    if (!this.on) return; const K = this.K, A = this.ax || [0, 0, 0], f = (K.avant ? 1 : 0) - (K.arriere ? 1 : 0) + A[1], r = (K.droite ? 1 : 0) - (K.gauche ? 1 : 0) + A[0], u = (K.sauter ? 1 : 0) - (K.esquiver ? 1 : 0) + A[2], s = K.courir ? 9 : 3.4, k = 1 - Math.exp(-dt * 7), cp = cos(this.pitch), W = [(-sin(this.yaw) * f * cp + cos(this.yaw) * r) * s, (sin(this.pitch) * f + u) * s, (-cos(this.yaw) * f * cp - sin(this.yaw) * r) * s]; this.ax = null;
    for (let i = 0; i < 3; i++) this.v[i] = lerp(this.v[i], W[i], k); const p = this.p; p.x += this.v[0] * dt; p.y += this.v[1] * dt; p.z += this.v[2] * dt; const bas = this.G.dedans(), R = bas ? 11 : 45, d = p.distanceTo(this.org); if (d > R) p.sub(this.org).multiplyScalar(R / d).add(this.org); p.y = max(p.y, bas ? this.org.y - 1 : max(height(p.x, p.z) + 0.25, 0.3));
    const c = this.G.camera; c.position.copy(p); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); if (abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); } this.G.joueur.view.visible = this.G.joueur.wing.visible = false; this.h0.t += dt; this.h0.m.visible = this.pose !== 3; if (this.h0.cerf) this.h0.cerf.mesh.visible = this.pose !== 3 && !!this.G.joueur.selle; if (this.G.monture && this.G.joueur.selle) this.G.monture().m.visible = false; if (this.tend > 0 && (this.tend -= dt) <= 0) this.dire('');
  }
  dire(t) { $('phm').textContent = t; this.tend = t ? 4 : 0; }
  afficher() {
    $('photo').classList.toggle('nu', this.masque); const h = this.h ?? this.G.heure(), m = Math.floor(h % 1 * 60), v = { phh: `${Math.floor(h)} h ${String(m).padStart(2, '0')}`, phe: `${Math.round(this.exp * 100)} %`, phc: `${Math.round(this.fov)}°`, phf: FILTRES[this.fil][0], php: POSES[this.pose] }; for (const i in v) $(i).textContent = v[i];
  }
  // Image à la finesse du rendu, filtre compris
  prendre() {
    const g = $('gl'); this.G.pipe.render(); const c = document.createElement('canvas'); c.width = g.width; c.height = g.height; const x = c.getContext('2d'); x.filter = this.css() || 'none'; x.drawImage(g, 0, 0); sfx('tick'); $('photo').classList.add('flash'); setTimeout(() => $('photo').classList.remove('flash'), 160);
    c.toBlob(async b => { try { if (window.fenetre?.photo) { const n = await window.fenetre.photo(await b.arrayBuffer()); this.dire(n ? `Enregistrée dans vos Images : ${n}` : 'L’image n’a pas pu être enregistrée.'); } else { const a = el('a'); a.href = URL.createObjectURL(b); a.download = 'Valdombre.png'; a.click(); this.dire('Image enregistrée.'); } } catch { this.dire('L’image n’a pas pu être enregistrée.'); } }, 'image/png');
  }
}
const abs = Math.abs;
