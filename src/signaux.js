// Signaux entre alliés : une roue de six messages courts. Et le bilan qui suit un grand combat à plusieurs.
import { $, el } from './ui.js';
export const SIGNAUX = [['Par ici !', '#ffe14a', 'tick'], ['À l’aide !', '#ff7a6a', 'cor'], ['Attention !', '#ff9d4a', 'growl'], ['Attendez', '#c8d0d4', 'ui'], ['On y va', '#8fe6ff', 'coin'], ['Merci !', '#7dffa0', 'cueillir']];
export class Roue {
  constructor(G) { this.G = G; this.on = false; this.x = this.y = 0; this.i = -1; const B = this.B = $('roue'); SIGNAUX.forEach(([t, c], i) => { const d = el('div', '', t), a = i / 6 * 6.283 - 1.571; d.style.setProperty('--c', c); d.style.transform = `translate(-50%,-50%) translate(${(Math.cos(a) * 190).toFixed(0)}px,${(Math.sin(a) * 118).toFixed(0)}px)`; d.append(el('small', '', String(i + 1))); B.append(d); }); this.l = [...B.children]; } // G : { seul(), envoyer(n), dire }
  ouvrir() { if (this.G.seul()) { this.G.dire('Aucun allié à prévenir', 'Les signaux servent dans une partie à plusieurs.'); return; } this.on = true; this.x = this.y = 0; this.viser(-1); this.B.hidden = false; }
  bouger(dx, dy) { this.x += dx; this.y += dy; const l = Math.hypot(this.x, this.y); if (l > 120) { this.x *= 120 / l; this.y *= 120 / l; } this.viser(l < 26 ? -1 : Math.round((Math.atan2(this.y, this.x) + 1.571 + 6.283) / 1.047) % 6); }
  viser(i) { this.i = i; this.l.forEach((d, k) => d.classList.toggle('on', k === i)); }
  fermer(i = this.i) { if (!this.on) return; this.on = false; this.B.hidden = true; if (i >= 0) this.G.envoyer(i); }
}
// Lignes brèves, à gauche : qui dit quoi
export function ligne(nom, c, t) { const B = $('signaux'), d = el('div'); d.style.setProperty('--c', c); d.append(el('b', '', nom), el('span', '', t)); B.append(d); while (B.children.length > 4) B.firstChild.remove(); setTimeout(() => d.remove(), 5200); }

const zero = () => [0, 0, 0, 0]; // dégâts infligés, coups reçus, parades et esquives, alliés relevés
export class Bilan {
  constructor(G) { this.G = G; this.v = zero(); this.calme = 0; this.t = 0; this.recus = new Map(); } // G : { seul(), moi(), pals(), envoyer(v) }
  noter(k, n = 1) { this.v[k] += n; }
  tick(dt, combat) { if (combat) { if (this.calme > 14) this.v = zero(); this.calme = 0; } else this.calme += dt; if (this.t > 0 && (this.t -= dt) <= 0) $('bilan').hidden = true; }
  // Fin d'un grand combat : chacun envoie ses chiffres, puis tous les affichent
  clore(titre) { if (this.G.seul() || !this.v.some(Boolean)) { this.v = zero(); return; } const v = this.v.map(n => Math.round(n)); this.v = zero(); this.titre = titre; this.t = 11; this.G.envoyer(v); this.recu(this.G.moi().id, v); }
  recu(id, v) { if (!Array.isArray(v)) return; this.recus.set(id, [0, 1, 2, 3].map(k => Math.max(0, Math.min(1e7, Math.round(+v[k]) || 0)))); clearTimeout(this.att); this.att = setTimeout(() => this.montrer(), 500); setTimeout(() => this.recus.delete(id), 9000); }
  montrer() {
    if (!(this.t > 0)) return; const G = this.G, l = [G.moi(), ...G.pals()].filter(p => this.recus.has(p.id)).map(p => ({ ...p, v: this.recus.get(p.id) })).sort((a, b) => b.v[0] - a.v[0]), B = $('bilan'); if (l.length < 2) return; const m = Math.max(1, l[0].v[0]), bat = k => { const q = Math.max(...l.map(p => p.v[k])); return q > 0 ? l.filter(p => p.v[k] === q) : []; }; B.textContent = ''; B.append(el('b', '', this.titre)); for (const p of l) { const d = el('div'); d.style.setProperty('--c', p.c); d.style.setProperty('--v', p.v[0] / m); const mieux = [...(bat(2).length === 1 && bat(2)[0] === p ? ['meilleure défense'] : []), ...(bat(3).length && bat(3).includes(p) ? [`${p.v[3]} allié${p.v[3] > 1 ? 's' : ''} relevé${p.v[3] > 1 ? 's' : ''}`] : [])]; d.append(el('span', '', p.nom), el('em', '', `${p.v[0].toLocaleString('fr')} dégâts`), el('i'), el('small', '', [p.v[1] ? `${p.v[1]} coup${p.v[1] > 1 ? 's' : ''} reçu${p.v[1] > 1 ? 's' : ''}` : 'aucun coup reçu', `${p.v[2]} parade${p.v[2] > 1 ? 's' : ''} ou esquive${p.v[2] > 1 ? 's' : ''}`, ...mieux].join(' · '))); B.append(d); } B.hidden = false;
  }
}
