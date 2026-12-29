// Tutoriel : onze étapes, abandonnable à tout moment (T).
import { height } from './world.js';
import { touche } from './commandes.js';
const T = touche, K = t => `<kbd>${t}</kbd>`;
export function createTuto(G) { // G : accès au jeu (player, combat, places, gear, toast, tick, fin)
  const P = G.player, camp = G.places.camps[0]; let i = 0, ok = 0, S = {}, on = true;
  const steps = [
    { t: 'Regardez autour de vous', s: 'Déplacez la souris, ou le stick droit de la manette.', init: () => { S = { y: P.yaw, k: 0 }; }, k: () => { S.k += Math.abs(P.yaw - S.y); S.y = P.yaw; return S.k / 2.2; } },
    { t: 'Marchez', get s() { return `${K(T('avant'))}${K(T('gauche'))}${K(T('arriere'))}${K(T('droite'))}, ou le stick gauche, pour vous déplacer.`; }, init: () => { S = { d: 0, x: P.pos.x, z: P.pos.z }; }, k: () => { S.d += Math.min(1, Math.hypot(P.pos.x - S.x, P.pos.z - S.z)); S.x = P.pos.x; S.z = P.pos.z; return S.d / 8; } },
    { t: 'Courez et sautez', get s() { return `Maintenez ${K(T('courir'))} en avançant, puis appuyez sur ${K(T('sauter'))}.`; }, init: () => { S = { r: 0, j: 0 }; }, k: dt => { if (P.sprint) S.r += dt; if (P.jumped) S.j = 1; return Math.min(1, S.r / 1.2) * 0.5 + S.j * 0.5; } },
    { t: 'Esquivez', get s() { return `${K(T('esquiver'))} : un écart qui évite les coups pendant un court instant. Faites-en deux.`; }, init: () => { S = { n: 0 }; }, on: { dash: () => S.n++ }, k: () => S.n / 2 },
    { t: 'Donnez deux coups de poing', get s() { return `${K(T('poing'))} : il interrompt et repousse un ennemi trop proche, quelle que soit votre arme.`; }, init: () => { S = { n: 0 }; }, on: { melee: () => S.n++ }, k: () => S.n / 2 },
    { t: 'Tirez à l’arc', get s() { return `Maintenez ${K(T('attaquer'))}, visez les cibles près du camp, puis relâchez. ${K(T('viser'))} rapproche la vue.`; }, init: () => { G.weapon(0); G.places.targets.forEach(t => t.hit = false); }, k: () => G.places.targets.filter(t => t.hit).length / 3, mark: () => G.places.targets.find(t => !t.hit) },
    { t: 'Récoltez du fer noir', get s() { return `Approchez d’un filon aux cristaux bleutés et frappez-le trois fois avec ${K(T('agir'))}.`; }, init: () => { S = { n: 0 }; const o = ore(); if (o) G.regrow(o); }, on: { mine: () => S.n++ }, k: () => S.n / 3, mark: ore },
    { t: 'Améliorez votre arc', get s() { return `Ouvrez la forge à l’enclume du camp avec ${K(T('agir'))}, puis améliorez l’Arc de guet.`; }, init: () => { S = { n: 0 }; const g = G.gear(); g.fer = Math.max(g.fer, 3); g.ess = Math.max(g.ess, 4); }, on: { forge: () => S.n++ }, k: () => S.n, mark: () => G.places.anvils[0] },
    { t: 'Affrontez une ombre', get s() { return `Quand ses yeux s’embrasent, elle va frapper : esquivez avec ${K(T('esquiver'))}, puis ripostez.`; }, init: () => { S = { n: 0, w: 1.5 }; }, on: { kill: () => S.n++ }, k: dt => { S.w -= dt; if (S.w < 0 && !S.n && !G.combat.enemies.some(e => e.src === 'tuto')) { S.w = 4; const a = P.yaw, x = P.pos.x - Math.sin(a) * 15, z = P.pos.z - Math.cos(a) * 15, c = height(x, z) > 1 ? [x, z] : [camp.x + 3, camp.z - 14]; const e = G.combat.add('rodeur', c[0], c[1], 'tuto', { hp: 0.7, dmg: 0.6 }); e.alert = true; } return S.n; } },
    { t: 'Soignez-vous', get s() { return `${K(T('potion'))} boit une potion. Elles se remplissent quand vous vous reposez à un camp.`; }, init: () => { S = { n: 0 }; const g = G.gear(); g.pot = Math.max(1, g.pot); P.hp = Math.min(P.hp, P.maxHp * 0.6); }, on: { drink: () => S.n++ }, k: () => S.n },
    { t: 'Consultez la carte', get s() { return `${K(T('carte'))} ouvre la carte. Cliquer sur un camp découvert vous y transporte.`; }, init: () => { S = { n: 0 }; }, on: { map: () => S.n++ }, k: () => S.n },
  ];
  function ore() { let b = null, m = 90; for (const o of G.places.ores) { const d = Math.hypot(o.x - camp.x, o.z - camp.z); if (d < m) { m = d; b = o; } } return b; }
  steps[0].init();
  return {
    get on() { return on; }, get i() { return i; }, n: steps.length,
    event(n) { if (on && !ok) steps[i].on?.[n]?.(); },
    mark() { return on && !ok ? steps[i].mark?.() : null; },
    stop() { on = false; G.combat.clear('tuto'); },
    update(dt) { if (!on) return null; const s = steps[i]; let k = 1; if (ok > 0) { ok -= dt; if (ok <= 0) { ok = 0; i++; if (i >= steps.length) { this.stop(); G.end(); return null; } steps[i].init?.(); return this.update(0); } } else { k = s.k(dt); if (k >= 1) { ok = 0.9; G.tick(); } } return { t: s.t, s: s.s, i, n: steps.length, k, ok: ok > 0 }; },
  };
}
