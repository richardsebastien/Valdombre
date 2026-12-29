// Coopération : un joueur héberge et fait foi pour les ennemis et le monde ; chaque PC gère son propre joueur.
// Les coups portés partent chez l'hôte ; les coups reçus sont jugés sur le PC du joueur visé, pour une esquive sans délai.
import { V, Foe, Guardian, GENRES } from './foes.js';
import { naitreColosse } from './colosses.js';
import { Reseau } from './net.js';
import { Allie, F, COULEURS } from './allies.js';
import { clamp } from './world.js';
import { sfx } from './audio.js';
import { version } from '../package.json';
import { Emplacements } from './parties.js';
import { mienne, coder } from './apparences.js';
const MAX = 4, CADENCE = 0.05, CLE = 'valdombre.coop', ARMES = ['s0', 's1', 's2', 'm0', 'm1', 'b0', 'b1', 'arc', 'd0', 'd1', 'd9', 'l0', 'l1', 'mp', 'f0', 'f1', 'f9'];
const r2 = v => Math.round(v * 100) / 100, num = (v, a = -1e5, b = 1e5, d = 0) => Number.isFinite(v) ? clamp(v, a, b) : d, vec = a => V(num(a?.[0]), num(a?.[1]), num(a?.[2])), t3 = v => [r2(v.x), r2(v.y), r2(v.z)];
export const nomPropre = t => String(t ?? '').replace(/[\u0000-\u001f<>&]/g, '').trim().slice(0, 16) || 'Voyageur';
export { COULEURS };
export const HOTE = new Emplacements(CLE, d => d.v === 1);
const moi = () => { let i = localStorage.getItem('valdombre.id'); if (!/^[a-z0-9-]{16,40}$/.test(i || '')) localStorage.setItem('valdombre.id', i = crypto.randomUUID()); return i; };

export class Coop {
  constructor(G) { this.G = G; this.on = false; this.hote = false; this.pals = []; this.code = ''; this.id = 0; }
  // ---- Ouverture et fermeture
  get sauvegarde() { return HOTE.dernier >= 0; }
  heros(id) { const l = [this.G.player, ...this.pals]; return id === undefined ? l : l.find(h => h.id === id); }
  pres(p, d) { return this.heros().filter(h => Math.hypot(h.pos.x - p.x, h.pos.z - p.z) < d).length; }
  // place : emplacement de sauvegarde ; une partie s'y trouve déjà, ou elle y commence
  async heberger(nom, place) {
    this.preparer(nom); this.hote = true; try { this.code = await this.res.heberger(); } catch (e) { this.lacher(); throw e; }
    HOTE.choisir(place); this.donnees = HOTE.lire() || { v: 1, monde: null, joueurs: {} }; this.on = true; this.lancer(0, this.donnees.monde, this.donnees.joueurs[moi()]?.perso); this.sauver();
  }
  async rejoindre(code, nom) {
    this.preparer(nom); this.hote = false; try { const l = await this.res.rejoindre(code); this.chez = l; this.code = code; await new Promise((ok, ko) => { this.accueil = { ok, ko }; setTimeout(() => ko(new Error('L’hôte ne répond pas.')), 12000); this.res.envoyer(l, { t: 'salut', v: version, nom: this.nom, pid: moi() }); }); } catch (e) { this.lacher(); throw e; } finally { this.accueil = null; }
  }
  preparer(nom) { this.lacher(); this.nom = nomPropre(nom); this.seq = 0; this.vuSeq = 0; this.n = 0; this.te = 0; this.res = new Reseau({ message: (l, m) => this.message(l, m), ferme: (l, r) => this.ferme(l, r), ouvert: () => { } }); }
  lancer(id, monde, perso) { this.id = this.G.player.id = id; this.G.veille(true); this.G.commencer(monde, perso, id); this.G.change(); }
  lacher() { this.res?.fermer(); this.res = null; this.on = false; this.pals.forEach(p => p.retirer()); this.pals = []; this.chez = null; this.code = ''; this.G.player.id = 0; this.G.veille(false); }
  quitter() { if (!this.res) return; if (this.on) this.sauver(); for (const l of this.res.liens) this.res.envoyer(l, { t: 'adieu' }); this.lacher(); this.G.change(); }
  ferme(l, raison) {
    if (this.accueil) { this.accueil.ko(new Error(raison)); return; } if (!this.on) return;
    if (!this.hote) { this.lacher(); this.G.fini(l.adieu ? 'L’hôte a quitté la partie.' : raison); return; }
    const p = l.joueur; if (!p) return; p.parti = true; this.pals = this.pals.filter(q => q !== p); p.retirer(); this.tous({ t: 'parti', id: p.id }); this.G.dire(`${p.nom} a quitté la partie`); this.G.change();
  }
  // ---- Envois
  tous(m, sauf) { if (this.res) for (const l of this.res.liens) if (l.joueur && l !== sauf) this.res.envoyer(l, m); }
  versHote(m) { if (this.chez) this.res.envoyer(this.chez, m); }
  numero() { return ++this.n; }
  naissance(e, o = {}) { if (this.hote) this.tous({ t: 'e+', l: [this.fiche(e, o)] }); e.fiche = o; }
  fiche(e, o = e.fiche || {}) { return { i: e.id, k: e.kind, s: e.src, p: t3(e.pos), m: Math.round(e.max), d: r2(e.dmg || 0), n: o.name, c: o.scale, e: o.emis, r: o.rim, f: e.af }; }
  oubli(l) { if (this.on && this.hote && l.length) this.tous({ t: 'e-', l: l.map(e => e.id) }); }
  mort(e, dir) { if (this.on && this.hote) this.tous({ t: 'e!', i: e.id, d: dir ? t3(dir) : null }); }
  coup(e, d, dir, o) { this.versHote({ t: 'h', i: e.id, d: r2(d), v: dir ? t3(dir) : [0, 0, 0], k: o.kb, p: o.poise, c: o.crit ? 1 : 0, b: o.brut ? 1 : o.perce ? 2 : 0, z: o.zone || 0, f: this.G.combat.brule(e) ? 1 : 0 }); }
  sonne(e, d) { this.versHote({ t: 's', i: e.id, d }); }
  gel(e, d) { this.versHote({ t: 'g', i: e.id, d }); }
  geste(n) { this.effets({ t: 'x', k: 'cp', n: ARMES.indexOf(n) }); }
  effet(k, p, d, a, b) { this.effets({ t: 'x', k, p: t3(p), d: d ? [r2(d.x), Math.round(d.y * 1000) / 1000, r2(d.z)] : null, a: r2(+a), b: +b || 0 }); }
  signal(n) { const p = this.G.player.pos; this.effets({ t: 'x', k: 'sg', n, p: t3(p) }); }
  bilan(v) { this.effets({ t: 'x', k: 'bi', v }); }
  eclair(l) { this.effets({ t: 'x', k: 'ec', l: l.map(t3) }); }
  effets(m) { if (!this.on) return; m.de = this.id; if (this.hote) this.tous(m); else this.versHote(m); }
  // Événement du monde : l'hôte l'applique et le diffuse, un invité le demande
  ev(k, a) { if (this.hote) { a = this.G.completer(k, a); this.G.fait(k, a, this.id); this.tous({ t: 'ev', k, a, de: this.id }); } else this.versHote({ t: 'dem', k, a }); }
  relever(p) { const m = { t: 'rel', id: p.id, par: this.nom }; if (this.hote) this.tous(m); else this.versHote(m); }
  repere(r) { this.effets({ t: 'x', k: 'pi', r: r && [r2(r.x), r2(r.y), r2(r.z), String(r.nom).slice(0, 40)] }); }
  // ---- Réception
  message(l, m) { try { (this.hote ? this.chezHote : this.chezInvite).call(this, l, m); } catch (e) { console.warn('message ignoré', m.t, e); } }
  chezHote(l, m) {
    if (m.t === 'salut') { this.accueillir(l, m); return; } const p = l.joueur; if (!p) return; const C = this.G.combat, foe = () => C.enemies.find(e => e.id === m.i && !e.dead);
    if (m.t === 'moi') p.etat(this.verifier(m.s)); else if (m.t === 'h') { const e = foe(); if (e) { e.tgt = p; e.tgtT = 2.5; e.hurt(num(m.d, 0, 1e5), vec(m.v), { kb: num(m.k, 0, 12, 3), poise: num(m.p, 0, 4, 1), crit: !!m.c, brut: m.b === 1, perce: m.b === 2, par: p.id, zone: num(m.z, 0, 9) | 0, feu: m.f === 1 }); } }
    else if (m.t === 's') foe()?.stagger(num(m.d, 0, 3)); else if (m.t === 'g') foe()?.freeze?.(num(m.d, 0, 6)); else if (m.t === 'x') { m.de = p.id; this.voir(m); this.tous(m, l); }
    else if (m.t === 'dem') { if (m.k === 'batir') m.a = { v: m.a?.v, b: m.a?.b, j: p.id }; if (m.k === 'a2port') m.a = { b: m.a?.b, j: p.id }; /* celui qui demande est celui qui paie */ if (this.G.permis(m.k, m.a)) this.ev(m.k, m.a); } else if (m.t === 'sv') this.garder(p, m.d);
    else if (m.t === 'rel') { if (m.id === this.id) this.G.releve(nomPropre(m.par)); else this.tous({ t: 'rel', id: num(m.id), par: p.nom }); } else if (m.t === 'adieu') { l.adieu = true; this.res.couper(l, ''); }
  }
  accueillir(l, m) {
    const non = r => { this.res.envoyer(l, { t: 'non', r }); setTimeout(() => this.res?.couper(l, ''), 500); }; if (l.joueur) return; if (m.v !== version) return non(`L’hôte joue en version ${version} et vous en ${nomPropre(m.v)}. Mettez les deux jeux à jour depuis le menu.`); if (this.pals.length >= MAX - 1) return non('La partie est complète : 4 joueurs au maximum.');
    const pid = /^[a-z0-9-]{16,40}$/.test(m.pid) ? m.pid : null; if (!pid || pid === moi() && !window.__pairs || this.pals.some(q => q.pid === pid)) return non('Ce joueur est déjà dans la partie.'); let id = 1; while (this.pals.some(q => q.id === id)) id++;
    const p = this.ajouter(id, nomPropre(m.nom)); p.pid = pid; l.joueur = p; this.res.envoyer(l, { t: 'ok', id, monde: this.G.monde(), perso: this.donnees.joueurs[pid]?.perso || null, j: this.heros().filter(h => h !== p).map(h => [h.id, h === this.G.player ? this.nom : h.nom]) });
    const E = this.G.combat.enemies.filter(e => !e.dead); for (let i = 0; i < E.length; i += 30) this.res.envoyer(l, { t: 'e+', l: E.slice(i, i + 30).map(e => this.fiche(e)), tot: 1 }); this.tous({ t: 'venu', id, nom: p.nom }, l); this.G.dire(`${p.nom} rejoint la partie`); this.G.change();
  }
  ajouter(id, nom) { const p = new Allie(id, nom, this.G.scene, this.G.player.wing); p.G = this.G.combat; this.pals.push(p); return p; }
  verifier(s) { const n = (i, a, b, d) => num(s?.[i], a, b, d); return [n(0), n(1), n(2), n(3, -1e4, 1e4), n(4, -2, 2), n(5, 0, 16383) | 0, n(6, 0, 6) | 0, n(7, 0, 1), n(8, 0, 5000), n(9, 1, 5000, 100), n(10, 0, 10) | 0, n(11, 0, 4095) | 0]; }
  chezInvite(l, m) {
    if (m.t === 'ok' && this.accueil) { this.on = true; for (const [id, nom] of m.j || []) this.ajouter(num(id, 0, 3) | 0, nomPropre(nom)); this.lancer(num(m.id, 1, 3) | 0, m.monde, m.perso); this.accueil.ok(); return; } if (m.t === 'non') { this.accueil?.ko(new Error(nomPropre2(m.r))); return; } if (!this.on) return; const C = this.G.combat;
    if (m.t === 's') { if (m.q <= this.vuSeq) return; this.vuSeq = m.q; for (const [id, ...s] of m.j) if (id !== this.id) this.pals.find(p => p.id === id)?.etat(this.verifier(s)); const I = new Map(C.enemies.map(e => [e.id, e])); for (const s of m.e) I.get(s[0])?.recevoir(s.map(v => num(v))); this.G.temps(num(m.h, 0, 24), num(m.r, 0, 1), num(m.T, 0, 5040)); }
    else if (m.t === 'e+') for (const f of m.l) this.naitre(f); else if (m.t === 'e-') { const S = new Set(m.l); for (const e of C.enemies) if (S.has(e.id)) e.remove(); C.enemies = C.enemies.filter(e => !e.dead); } else if (m.t === 'e!') C.enemies.find(e => e.id === m.i && !e.dead && !e.boss)?.die(m.d ? vec(m.d) : undefined);
    else if (m.t === 'x') this.voir(m); else if (m.t === 'ev') this.G.fait(m.k, m.a, m.de); else if (m.t === 'venu') { this.ajouter(num(m.id, 1, 3) | 0, nomPropre(m.nom)); this.G.dire(`${nomPropre(m.nom)} rejoint la partie`); this.G.change(); } else if (m.t === 'parti') { const p = this.pals.find(q => q.id === m.id); if (p) { p.parti = true; this.pals = this.pals.filter(q => q !== p); p.retirer(); this.G.dire(`${p.nom} a quitté la partie`); this.G.change(); } }
    else if (m.t === 'rel') { if (m.id === this.id) this.G.releve(nomPropre(m.par)); } else if (m.t === 'adieu') { l.adieu = true; this.res.couper(l, ''); }
  }
  naitre(f) {
    const C = this.G.combat, p = vec(f.p); if (C.enemies.some(e => e.id === f.i)) return; let e; if (f.k === 'gardien') { e = new Guardian(C, { loin: true }); e.id = f.i; e.max = e.hp = num(f.m, 1, 1e6, 6200); C.enemies.push(e); C.onBoss?.(e); return; }
    e = naitreColosse(C, f.k, { loin: true }); if (e) { e.id = f.i; e.max = e.hp = num(f.m, 1, 1e6, 5000); C.enemies.push(e); return; } if (!GENRES.includes(f.k)) return; e = new Foe(C, p.x, p.z, f.k, String(f.s ?? ''), { loin: true, max: num(f.m, 1, 1e6, 60), dm: num(f.d, 0, 200, 10), name: f.n ? String(f.n).slice(0, 60) : undefined, scale: f.c ? num(f.c, 0.4, 3, 1) : undefined, emis: f.e, rim: f.r, af: f.f }); e.id = f.i; C.enemies.push(e);
  }
  // Gestes et pouvoirs des autres joueurs
  voir(m) {
    const p = this.pals.find(q => q.id === m.de), C = this.G.combat; if (!p) return; if (m.k === 'pi') { this.G.repere(p, m.r ? { ...vec(m.r), x: num(m.r[0]), y: num(m.r[1]), z: num(m.r[2]), nom: String(m.r[3] ?? '').slice(0, 40) } : null); return; } if (m.k === 'cp') { p.geste(ARMES[m.n]); return; } if (m.k === 'bi') { this.G.bilan(p, m.v); return; } if (m.k === 'ec') { const l = (m.l || []).slice(0, 8).map(vec); if (l.length > 1) C.eclairVu(l); return; }
    const q = vec(m.p); if (m.k === 'sg') { this.G.signal(p, num(m.n, 0, 5) | 0, q); return; } if (m.k === 'so') { this.G.partage(p, num(m.a, 0, 0.5)); return; } if (m.k === 'fx') { C.faucher(q, vec(m.d).normalize(), m.a < 0 ? -1 : 1, 0, { vu: p, feu: m.b ? 1 : 0 }); return; } if (m.k === 'fl') C.shoot(q, vec(m.d).normalize(), num(m.a, 0, 1), 0, !!(m.b & 1), { vu: true, lance: !!(m.b & 2) }); else if (m.k === 'on') { C.waveFx(q, num(m.a, 1, 20), num(m.b, 0, 0xffffff)); sfx('boom', clamp(1.1 - q.distanceTo(C.player.pos) / 60, 0, 1), q); } else if (m.k === 'no') C.novaVue(q, num(m.a, 1, 20)); else if (m.k === 'gr') { p.liane = { p: q, t: m.a ? 0.25 : 1.7, bref: !!m.a }; p.say('grappin', 1); }
  }
  // ---- À chaque image
  tick(dt, cam) { if (!this.on) return; const M = this.G.player; for (const p of this.pals) { p.update(dt, cam); if (p.liane) this.G.combat.bolts.add(p.main(), p.liane.p, 0x7ad04a, 0.05, 0.08, 0.005); const x = M.pos.x - p.pos.x, z = M.pos.z - p.pos.z, d = Math.hypot(x, z); if (d < 0.85 && Math.abs(M.pos.y - p.pos.y) < 1.5) { if (!p.dead && !M.dead) { const a = d > 0.05 ? Math.atan2(x, z) : this.id * 1.7, q = Math.min(0.85 - d, dt * 4); M.pos.x += Math.sin(a) * q; M.pos.z += Math.cos(a) * q; } if (d < 0.6) p.m.visible = false; } } /* on s'écarte au lieu de se superposer */ if ((this.te += dt) < CADENCE) return; this.te = Math.min(this.te - CADENCE, CADENCE); const G = this.G, s = this.monEtat();
    if (!this.hote) { this.res.vite(this.chez, { t: 'moi', s }); return; } if (!this.pals.length) return;
    const m = JSON.stringify({ t: 's', q: ++this.seq, h: Math.round(G.heure() * 1000) / 1000, r: G.pluie(), T: r2(G.duree() % 5040), j: [[this.id, ...s], ...this.pals.map(p => [p.id, r2(p.vers.x), r2(p.vers.y), r2(p.vers.z), r2(p.yawV || 0), r2(p.pitch), p.f, p.w, r2(p.charge), Math.round(p.hp), Math.round(p.maxHp), p.lv, p.look || 0])], e: G.combat.enemies.filter(e => !e.dead).map(e => e.etat()) }); for (const l of this.res.liens) if (l.joueur) this.res.vite(l, m); }
  monEtat() { const p = this.G.player, f = (p.ground ? F.sol : 0) | (p.swim ? F.nage : 0) | (p.glide ? F.plane : 0) | (p.sprint ? F.court : 0) | (p.guard ? F.garde : 0) | (p.drawing ? F.bande : 0) | (p.drink > 0 ? F.boit : 0) | (p.dead ? F.mort : 0) | (p.dashT > 0 ? F.ruade : 0) | (p.bord ? F.bord : p.fige ? F.peche : 0) | (p.selle ? F.selle : 0) | (p.lampOn ? F.lampe : 0); return [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.yaw), r2(p.pitch), f, p.w, r2(p.charge), Math.ceil(p.hp), Math.round(p.maxHp), p.gear.lv[p.w], coder(mienne())]; }
  // ---- Sauvegarde : une partie à plusieurs, distincte du solo, tenue par l'hôte
  sauver() { if (!this.on) return; const d = this.G.player.dead ? null : this.G.perso(); if (!this.hote) { if (d) this.versHote({ t: 'sv', d }); return; } this.donnees.monde = this.G.monde(); if (d) this.donnees.joueurs[moi()] = { nom: this.nom, perso: d }; this.ecrire(); }
  garder(p, d) { if (!d || typeof d !== 'object' || JSON.stringify(d).length > 60000) return; const J = this.donnees.joueurs; J[p.pid] = { nom: p.nom, perso: d }; const k = Object.keys(J); if (k.length > 24) delete J[k.find(q => q !== moi() && q !== p.pid)]; this.ecrire(); }
  ecrire() { try { HOTE.ecrire(this.donnees); } catch (e) { console.warn('sauvegarde', e); } }
}
const nomPropre2 = t => String(t ?? '').slice(0, 200) || 'L’hôte a refusé la connexion.';
