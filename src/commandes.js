// Commandes : clavier et souris avec touches au choix, manette, et parcours des menus à la manette.
// Une action a un nom ; le reste du jeu ne connaît que ces noms, jamais les touches.
import { $, el } from './ui.js';
const { abs, hypot, max, min, sign } = Math, borne = (v, a, b) => max(a, min(b, v));
// [action, libellé, touches d'origine, bouton de manette]. « k: » désigne une lettre, où qu'elle soit sur le clavier ; sinon c'est une place
export const ACTIONS = [
  ['avant', 'Avancer', ['KeyW']], ['arriere', 'Reculer', ['KeyS']], ['gauche', 'Aller à gauche', ['KeyA']], ['droite', 'Aller à droite', ['KeyD']], ['courir', 'Courir', ['ShiftLeft', 'ShiftRight'], 10], ['sauter', 'Sauter ; maintenir en l’air pour planer', ['Space'], 0], ['esquiver', 'Esquiver', ['ControlLeft', 'ControlRight', 'k:c'], 1],
  ['attaquer', 'Attaquer ; maintenir pour bander l’arc', ['Mouse0'], 7], ['viser', 'Viser, se garder ou lancer le pouvoir de l’arme', ['Mouse2'], 6], ['poing', 'Coup de poing : interrompt et repousse', ['k:v', 'Mouse1'], 3], ['agir', 'Parler, cueillir, pêcher, miner, forger', ['k:e'], 2], ['potion', 'Boire une potion', ['k:r'], 12], ['elixir', 'Boire l’élixir emporté', ['k:b'], 14], ['grappin', 'Grappin de ronce, une fois trouvé', ['k:x'], 15], ['lampe', 'Lanterne', ['k:f'], 13],
  ['carte', 'Carte, voyage rapide et repères', ['k:m'], 8], ['journal', 'Journal', ['k:j']], ['repere', 'Marquer l’endroit visé, ou effacer', ['k:g'], 11], ['mini', 'Mini-carte : proche, large, masquée', ['k:n']], ['photo', 'Mode photo', ['k:p']],
  ['monture', 'Appeler le cerf, ou en descendre', ['k:h'], undefined, 13], ['signal', 'Signal aux alliés : maintenir et choisir', ['k:y'], undefined, 11],
]; // cinquième valeur : bouton de manette à maintenir
const LONGUES = Object.fromEntries(ACTIONS.filter(a => a[4] !== undefined).map(a => [a[4], a[0]])), TENIR = 0.38;
const PAR = Object.fromEntries(ACTIONS.map(a => [a[0], a])), PLACE = { avant: 'KeyW', arriere: 'KeyS', gauche: 'KeyA', droite: 'KeyD', courir: 'ShiftLeft', sauter: 'Space' }; // ce que lit le joueur
const NOMS = { ShiftLeft: 'Maj', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', Space: 'Espace', Enter: 'Entrée', Tab: 'Tab', Backspace: 'Retour arrière', CapsLock: 'Verr. Maj', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: 'Clic gauche', Mouse1: 'Clic molette', Mouse2: 'Clic droit', Mouse3: 'Souris 4', Mouse4: 'Souris 5', Insert: 'Inser', Delete: 'Suppr', Home: 'Début', End: 'Fin', PageUp: 'Page préc.', PageDown: 'Page suiv.' };
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vue', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'], SONY = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Créer', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'], INTERDITES = new Set(['Escape', 'F3', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7']);
let moi = null;
// Nom de la touche ou du bouton d'une action, pour les textes du jeu
export const touche = a => moi ? moi.nom(a) : (PAR[a]?.[2][0] || a).replace(/^(k:|Key)/, '').toUpperCase();
export class Commandes {
  constructor(G) { // G : { opt, garder, etat, joueur, faire(action), secousse, cible }
    moi = this; this.G = G; this.tenues = new Map(); this.disp = null; this.manette = false; this.bt = []; this.attente = null; this.rep = 0; this.vib = 0; this.sc = 0; this.pointe = { x: 0.5, y: 0.5 }; if (!G.opt.touches || typeof G.opt.touches !== 'object') G.opt.touches = {}; for (const a in G.opt.touches) { const l = G.opt.touches[a]; if (!Array.isArray(l) || !PAR[a]) { delete G.opt.touches[a]; continue; } const r = l.filter(c => !INTERDITES.has(c)); if (r.length) G.opt.touches[a] = r; else delete G.opt.touches[a]; }
    navigator.keyboard?.getLayoutMap?.().then(m => { this.disp = m; this.libeller(); }).catch(() => { }); this.libeller();
  }
  // ---- Clavier et souris
  // Une touche choisie par le joueur l'emporte sur celles d'origine, y compris pour les actions ajoutées depuis
  codes(a) { const T = this.G.opt.touches, c = T[a]; if (Array.isArray(c)) return c.filter(x => typeof x === 'string'); const pris = new Set(Object.entries(T).flatMap(([k, l]) => k !== a && Array.isArray(l) ? l : [])); return (PAR[a]?.[2] || []).filter(x => !pris.has(x)); }
  action(code, key) { const k = key?.length === 1 ? 'k:' + key.toLowerCase() : ''; let l = null; for (const [a] of ACTIONS) for (const c of this.codes(a)) { if (c === code) return a; if (k && c === k) l = a; } return l; }
  nomTouche(c) { if (!c) return '—'; if (c.startsWith('k:')) return c.slice(2).toUpperCase(); if (NOMS[c]) return NOMS[c]; const q = this.disp?.get(c); return (q || c.replace(/^(Key|Digit|Numpad)/, '')).toUpperCase(); }
  boutons() { return /054c|sony|dualsense|dualshock|playstation/i.test(this.pad?.id || '') ? SONY : XBOX; }
  nom(a) { return this.manette && PAR[a]?.[4] !== undefined ? `${this.boutons()[PAR[a][4]]} maintenu` : this.manette && PAR[a]?.[3] !== undefined ? this.boutons()[PAR[a][3]] : this.nomTouche(this.codes(a)[0]); }
  // Touche enfoncée ou relâchée pendant le jeu. Chaque touche garde l'action qu'elle avait à l'appui
  presser(code, a) { this.tenues.set(code, a); this.jouer(a, true); }
  lacher(code) { const a = this.tenues.get(code); if (a === undefined) return; this.tenues.delete(code); if (![...this.tenues.values()].includes(a)) this.jouer(a, false); }
  jouer(a, on) {
    const P = this.G.joueur(); if (!P) return; if (a === 'courir' && this.G.opt.bascule) { if (on) P.keys.ShiftLeft = !P.keys.ShiftLeft; return; } if (PLACE[a]) P.keys[PLACE[a]] = on; if (a === 'attaquer') P.mouse0 = on; if (a === 'viser') P.mouse2 = on; if (on) this.G.faire(a); else this.G.finir?.(a);
  }
  relacher() { this.tenues.clear(); const P = this.G.joueur(); if (P) P.axe = null; }
  // Une main sur la souris ou le clavier : les invites redeviennent celles du clavier
  auClavier() { if (this.manette) { const P = this.G.joueur(); if (P) { P.axe = null; if (!this.G.opt.bascule) P.keys.ShiftLeft = false; } for (const [a, , , i] of ACTIONS) if (i !== undefined && i !== 10 && this.bt[i]) this.jouer(a, false); this.lacherLongues(); this.manette = false; document.body.classList.remove('manette'); this.libeller(); } }
  // La manette rend la main : ce qu'elle tenait est abandonné
  lacherLongues() { for (const i in this.tenue || {}) if (this.tenue[i] === -1) this.G.annuler?.(LONGUES[i]); this.tenue = {}; }
  libeller() { for (const e of document.querySelectorAll('[data-a]')) { const t = this.manette && e.dataset.b !== undefined ? this.boutons()[+e.dataset.b] : e.dataset.a === 'echap' ? 'Échap' : this.nom(e.dataset.a); if (e.textContent !== t) e.textContent = t; } this.G.change?.(); }
  // ---- Réglage des touches
  liste(B) {
    B.textContent = ''; const N = this.boutons(); for (const [a, t, , b, L] of ACTIONS) { const d = el('div', 'tch'), k = el('button', 'plein doux', this.codes(a).map(c => this.nomTouche(c)).filter((x, i, l) => l.indexOf(x) === i).join(' ou ') || 'Aucune'); k.title = 'Cliquez, puis appuyez sur la nouvelle touche'; k.onclick = () => { this.attente = { a, B, t: performance.now() }; for (const q of B.querySelectorAll('.attend')) q.classList.remove('attend'); k.classList.add('attend'); k.textContent = 'Appuyez sur une touche…'; }; d.append(el('span', '', t), el('kbd', '', L !== undefined ? `${N[L]} maintenu` : b === undefined ? a === 'journal' ? 'Pause' : ['avant', 'arriere', 'gauche', 'droite'].includes(a) ? 'Stick' : '—' : N[b]), k); B.append(d); }
    const r = el('button', 'plein doux', 'Rétablir les touches d’origine'); r.onclick = () => { this.G.opt.touches = {}; this.G.garder(); this.libeller(); this.liste(B); }; B.append(r);
  }
  annuler() { if (!this.attente) return; const B = this.attente.B; this.attente = null; this.liste(B); }
  // Renvoie vrai si la touche vient d'être choisie pour une action
  capter(code, key) {
    const A = this.attente; if (!A) return false; if (code === 'Mouse0' && performance.now() - A.t < 250) return true; this.attente = null; const T = this.G.opt.touches;
    if (code !== 'Escape' && !INTERDITES.has(code)) { const c = key?.length === 1 && /[a-z]/i.test(key) && !PLACE[A.a] ? 'k:' + key.toLowerCase() : code, autre = this.action(code, key), vieux = this.codes(A.a); if (autre && autre !== A.a) { const r = this.codes(autre).filter(x => x !== code && x !== 'k:' + key?.toLowerCase()); T[autre] = r.length ? r : vieux.slice(0, 1); } T[A.a] = [c]; this.G.garder(); this.libeller(); }
    this.liste(A.B); return true;
  }
  // ---- Manette, relevée à chaque image
  tick(dt) {
    let g = null; for (const p of navigator.getGamepads?.() || []) if (p?.connected && p.mapping === 'standard') { g = p; break; } const P = this.G.joueur(); if (!g || !document.hasFocus() && !window.__test) { if (this.bt.length) { this.lacherLongues(); this.bt = []; if (P) { P.axe = null; P.mouse0 = P.mouse2 = false; P.keys = {}; } } return; } this.pad = g; this.essayer(g);
    const st = (i, m) => { const x = g.axes[i] || 0, y = g.axes[i + 1] || 0, l = hypot(x, y); if (l < m) return [0, 0, 0]; const k = min(1, (l - m) / (0.96 - m)); return [x / l * k, y / l * k, k]; }, G1 = st(0, 0.17), D1 = st(2, 0.13), b = g.buttons.map((q, i) => i === 6 || i === 7 ? q.value > 0.32 : q.pressed), neuf = i => b[i] && !this.bt[i], fin = i => !b[i] && this.bt[i];
    if (!this.manette && (G1[2] > 0.3 || D1[2] > 0.3 || b.some((q, i) => q && !this.bt[i]))) { this.manette = true; document.body.classList.add('manette'); this.libeller(); } if (!this.manette) { this.bt = b; return; }
    const e = this.G.etat(); if (e === 'play') this.enJeu(dt, G1, D1, b, neuf, fin); else { if (P) P.axe = null; if (e === 'photo') this.G.photo?.(dt, G1, D1, neuf, b); else if (e === 'map') this.surCarte(dt, G1, neuf, D1); else this.auMenu(dt, G1, D1, neuf, e); }
    this.bt = b; this.secouer(g, dt);
  }
  enJeu(dt, L, R, b, neuf, fin) {
    const P = this.G.joueur(), o = this.G.opt; P.axe = L[2] > 0 ? { f: -L[1], r: L[0] } : null; if (neuf(10)) P.keys.ShiftLeft = !P.keys.ShiftLeft; if (!L[2] && P.keys.ShiftLeft && !o.bascule) P.keys.ShiftLeft = false;
    if (this.G.roue?.(R)) this.ac = 0; else if (R[2] > 0) { this.ac = min(1, (this.ac || 0) + dt * (R[2] > 0.92 ? 1.4 : -3)); const v = (R[2] ** 1.7) * (2.5 + 1.7 * max(0, this.ac)) * (+o.sensm || 1) * (this.G.cible?.() ? 0.5 : 1) * dt / 0.0021 / P.sens; P.look(R[0] / R[2] * v, R[1] / R[2] * v * 0.72 * (o.inv ? -1 : 1)); } else this.ac = 0;
    for (const [a, , , i] of ACTIONS) if (i !== undefined && i !== 10 && !LONGUES[i]) { if (neuf(i)) this.jouer(a, true); else if (fin(i)) this.jouer(a, false); }
    // Boutons à double usage : bref, l'action ordinaire ; maintenu, l'autre
    for (const i in LONGUES) { const T = this.tenue ??= {}, bref = ACTIONS.find(a => a[3] === +i)?.[0]; if (neuf(+i)) T[i] = 0; else if (b[i] && T[i] >= 0) { if ((T[i] += dt) > TENIR) { T[i] = -1; this.jouer(LONGUES[i], true); } } else if (fin(+i)) { if (T[i] === -1) this.jouer(LONGUES[i], false); else if (bref) { this.jouer(bref, true); this.jouer(bref, false); } T[i] = undefined; } } if (neuf(4)) P.cycle(-1); if (neuf(5)) P.cycle(1); if (neuf(9)) this.G.echap();
  }
  // Petit banc d'essai du panneau Commandes : boutons, sticks et vibrations de la manette branchée
  essayer(g) { const B = $('essai'); if (!B?.parentElement.offsetParent) return; const N = this.boutons(); if (this.ess !== g.id) { this.ess = g.id; B.textContent = ''; B.append(el('p', '', 'Manette reconnue. Les boutons s’allument quand vous appuyez ; B et Menu ferment ce panneau.')); this.essB = N.map(n => { const s = el('span', '', n); B.append(s); return s; }); this.essS = [0, 1].map(i => { const s = el('span', '', i ? 'Droit' : 'Gauche'); B.append(s); return s; }); const v = el('button', '', 'Faire vibrer'); v.onclick = () => this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 500, strongMagnitude: 0.9, weakMagnitude: 0.9 })?.catch?.(() => { }); B.append(v); } this.essB.forEach((s, i) => s.classList.toggle('on', (g.buttons[i]?.value || 0) > 0.3 || !!g.buttons[i]?.pressed)); this.essS.forEach((s, i) => { const x = g.axes[i * 2] || 0, y = g.axes[i * 2 + 1] || 0; s.classList.toggle('on', hypot(x, y) > 0.2); }); }
  // La carte se parcourt avec un curseur
  surCarte(dt, L, neuf, R) {
    const m = $('mapc'), r = m.getBoundingClientRect(), p = this.pointe, c = $('curseur'); const V = $('mapl'), D = V.offsetParent ? (V.getBoundingClientRect().right - r.left) / r.width : 1; p.x = borne(p.x + L[0] * dt * 0.75, 0, D - 0.02); p.y = borne(p.y + L[1] * dt * 0.75, 0, 1); const o = { clientX: r.left + p.x * r.width, clientY: r.top + p.y * r.height, bubbles: true }; c.style.transform = `translate(${o.clientX}px,${o.clientY}px)`; const vol = p.x > 1 ? document.elementFromPoint(o.clientX, o.clientY)?.closest?.('#mapl button') : null; if (p.x > 1) { if (neuf(0)) vol?.click(); if (R?.[2] > 0.2) V.scrollTop += R[1] * dt * 900; if (neuf(1) || neuf(8) || neuf(9)) this.G.echap(); return; } if (L[2]) m.dispatchEvent(new MouseEvent('mousemove', o)); if (neuf(0)) m.dispatchEvent(new MouseEvent('click', o)); if (neuf(2)) m.dispatchEvent(new MouseEvent('contextmenu', o)); if (neuf(1) || neuf(8) || neuf(9)) this.G.echap();
  }
  racine() { return [...document.querySelectorAll('.screen.on')].at(-1); }
  cibles(r) { return [...r.querySelectorAll('button,select,input,summary')].filter(e => !e.disabled && e.offsetParent && (e.checkVisibility?.() ?? true) && e.getBoundingClientRect().width > 0); }
  auMenu(dt, L, R, neuf, etat) {
    const r = this.racine(); if (!r) return; if (R[2] > 0.2) { let q = r.contains(document.activeElement) ? document.activeElement : r; while (q && q !== r.parentElement && q.scrollHeight <= q.clientHeight + 4) q = q.parentElement; (q || r).scrollTop += R[1] * dt * 1400; }
    if (neuf(1) || neuf(9)) { const v = etat === 'menu' || etat === 'pause' ? r.querySelector('.panel:not([hidden])') : null; if (v) this.G.fermer?.(); else this.G.echap(); return; }
    const l = this.cibles(r); if (!l.length) return; let a = document.activeElement; if (!l.includes(a)) { a = l.find(e => e.matches('.panel *')) || l.find(e => e.classList.contains('plein') || e.id === 'cont' && !e.hidden) || l[0]; a.focus(); }
    if (neuf(4) || neuf(5)) { const t = [...r.querySelectorAll('.tabs button')].filter(e => e.offsetParent), i = t.findIndex(e => e.getAttribute('aria-pressed') === 'true'); if (t.length) { const n = t[(i + (neuf(5) ? 1 : -1) + t.length) % t.length], id = n.parentElement.id, k = t.indexOf(n); n.click(); this.garder(id, k); } return; }
    if (neuf(0)) { const k = l.indexOf(a); if (a.tagName === 'SELECT') this.pas(a, 1); else { a.click(); if (!a.isConnected || a.disabled) { const n = this.racine() === r ? this.cibles(r) : []; n[min(k, n.length - 1)]?.focus(); } } return; }
    let dx = neuf(15) ? 1 : neuf(14) ? -1 : 0, dy = neuf(13) ? 1 : neuf(12) ? -1 : 0; if (L[2] > 0.55) { this.rep -= dt; if (this.rep <= 0) { this.rep = this.tenu ? 0.13 : 0.34; this.tenu = true; if (abs(L[0]) > abs(L[1])) dx = sign(L[0]); else dy = sign(L[1]); } } else { this.rep = 0; this.tenu = false; } if (!dx && !dy) return;
    if (dx && (a.type === 'range' || a.tagName === 'SELECT')) { this.pas(a, dx); return; } const A = a.getBoundingClientRect(), cx = A.left + A.width / 2, cy = A.top + A.height / 2; let b = null, m = 1e9; for (const e of l) { if (e === a) continue; const q = e.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, av = dx ? (dx > 0 ? q.left - A.left : A.right - q.right) : (dy > 0 ? q.top - A.top : A.bottom - q.bottom), co = dx ? abs(y) : max(0, abs(x) - (q.width + A.width) / 2) + abs(x) * 0.15; if (av < 3) continue; const d = av + co * 2.6; if (d < m) { m = d; b = e; } }
    if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  garder(id, k) { const p = id && $(id); (p?.children[max(0, min(k, p.children.length - 1))])?.focus?.(); }
  pas(e, d) { if (e.tagName === 'SELECT') e.selectedIndex = (e.selectedIndex + d + e.options.length) % e.options.length; else e.value = +e.value + d * max(+e.step || 1, (e.max - e.min) / 20); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
  // Vibrations : suivent les secousses de l'écran
  secouer(g, dt) { const s = this.G.secousse?.() || 0; this.vib -= dt; if (this.G.opt.vibre !== false && s > this.sc + 0.06 && this.vib <= 0) { this.vib = 0.09; const k = min(1, s); g.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 200 * k, strongMagnitude: k * 0.8, weakMagnitude: min(1, k * 1.1) })?.catch?.(() => { }); } this.sc = s; }
}
