// Emplacements de sauvegarde, pour le solo et pour les parties hébergées. L'emplacement 1 garde la clé d'origine : une ancienne partie s'y retrouve.
import { $, el } from './ui.js';
import { biomeAt, BIOMES, VILLAGES, MER } from './world.js';
export const PLACES = 5;
export class Emplacements {
  constructor(base, valide) { this.base = base; this.valide = valide; const a = Math.floor(+localStorage.getItem(base + '.actif')); this.actif = a >= 0 && a < PLACES ? a : 0; }
  cle(i) { return i ? `${this.base}.${i + 1}` : this.base; }
  brut(i) { return localStorage.getItem(this.cle(i)); }
  lire(i = this.actif) { try { const d = JSON.parse(this.brut(i)); return d && this.valide(d) ? d : null; } catch { return null; } }
  ecrire(d) { localStorage.setItem(this.cle(this.actif), JSON.stringify({ ...d, date: Date.now() })); }
  choisir(i) { this.actif = i; localStorage.setItem(this.base + '.actif', i); }
  // Premier emplacement vraiment vide ; une sauvegarde illisible n'est jamais écrasée sans le demander
  get libre() { for (let i = 0; i < PLACES; i++) if (this.brut(i) === null) return i; return -1; }
  get dernier() { if (this.lire()) return this.actif; let b = -1, m = -1; for (let i = 0; i < PLACES; i++) { const d = this.lire(i); if (d && (d.date || 0) > m) { m = d.date || 0; b = i; } } return b; } // la dernière jouée, sinon la plus récente
  effacer(i) { localStorage.removeItem(this.cle(i)); }
}
const s = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
// Ce qu'on montre d'une partie ; m : état du monde, p : position du joueur
function resume(m, p, date) {
  const t = Math.floor((+m?.elapsed || 0) / 60), n = l => (Array.isArray(l) ? l : []).filter(Boolean).length, l = [`${t >= 60 ? `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}` : `${t} min`} de jeu${date ? `, enregistrée le ${new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : ''}`];
  l.push(`${s(n(m?.lit), 'phare')} sur 5, ${s(n(m?.bast), 'village')} sur 3${m?.bossDone ? ', Gardien vaincu' : ''}`); if (+m?.cycle) l.push(`Nouvelle partie + ${Math.floor(+m.cycle)}`);
  if (Array.isArray(p) && p.slice(0, 3).every(Number.isFinite) && Math.abs(p[0]) < 2048 && (Math.abs(p[2]) < 2048 || p[2] < MER)) { const v = VILLAGES.find(v => Math.hypot(v.x - p[0], v.z - p[2]) < 60); l.push(v ? v.name : (p[2] < MER ? 'Nocterive, ' : '') + BIOMES[biomeAt(p[0], p[2])]?.name || 'Mont Valdombre'); } return l;
}
export const resumeSolo = d => resume(d, d.p, d.date), resumeCoop = d => [...resume(d.monde, null, d.date), `Avec ${Object.values(d.joueurs || {}).map(j => String(j?.nom || '')).filter(Boolean).join(', ') || 'personne pour l’instant'}`];
// Dessine la liste ; o : { resume, charger(i), nouvelle(i), change() }
export function dessiner(id, E, o) {
  const B = $(id); B.textContent = ''; for (let i = 0; i < PLACES; i++) {
    const d = E.lire(i), abime = !d && E.brut(i) !== null, c = el('div', 'emp' + (d && i === E.dernier ? ' on' : '')), t = el('div'), a = el('div', 'act'), bouton = (n, f, q = 'plein') => { const b = el('button', q, n); b.onclick = f; a.append(b); return b; }; t.append(el('b', '', `Partie ${i + 1}`)); for (const x of d ? o.resume(d) : [abime ? 'Sauvegarde illisible' : 'Emplacement libre']) t.append(el('span', '', x));
    if (d) bouton('Jouer', () => o.charger(i)); else if (!abime) bouton('Commencer', () => o.nouvelle(i), 'plein doux');
    if (d || abime) { let sur = -1e9; const b = bouton('Effacer', () => { const t = performance.now() - sur; if (t < 600) return; /* un double-clic n'est pas une confirmation */ if (t > 4000) { sur = performance.now(); b.textContent = 'Vraiment effacer ?'; setTimeout(() => { b.textContent = 'Effacer'; }, 4000); return; } E.effacer(i); dessiner(id, E, o); o.change?.(); }, 'plein doux'); }
    c.append(t, a); B.append(c);
  }
}
