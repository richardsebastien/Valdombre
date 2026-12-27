// Connexion entre joueurs : mise en relation par code (PeerJS), puis liaison directe WebRTC.
// Deux canaux : « fiable » (événements, dans l'ordre) et « vite » (positions, une perte n'est pas renvoyée).
// Pour passer un jour par un serveur dédié, il suffit de fournir une autre classe avec les mêmes méthodes.
import { Peer } from 'peerjs';
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PREFIXE = 'valdombre-coop1-', LONG = 6, SILENCE = 12000;
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(LONG)), v => LETTRES[v % LETTRES.length]).join('');
export const codePropre = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG);
const reglage = () => ({ debug: 0, ...(window.__pairs || {}) }); // __pairs : service local pour les essais
const TEXTE = { 'peer-unavailable': 'Aucune partie ne correspond à ce code. Vérifiez-le auprès de l’hôte.', network: 'Le service de mise en relation est injoignable. Vérifiez votre connexion.', 'browser-incompatible': 'La liaison directe est bloquée sur ce PC.' };
const dire = e => TEXTE[e?.type] || (/server|socket/.test(e?.type || '') ? TEXTE.network : 'La connexion a échoué. Réessayez.');

export class Reseau {
  constructor(on) { this.on = on; this.liens = new Set(); this.garde = setInterval(() => this.veiller(), 1500); }
  async heberger() { for (let i = 0; ; i++) { const c = code(); try { await this.ouvrir(PREFIXE + c); this.code = c; this.pair.on('connection', x => this.brancher(x)); return c; } catch (e) { this.pair?.destroy(); if (e?.type !== 'unavailable-id' || i > 3) throw new Error(dire(e)); } } }
  async rejoindre(c) {
    c = codePropre(c); if (c.length !== LONG) throw new Error(`Le code compte ${LONG} lettres ou chiffres.`); try { await this.ouvrir(); } catch (e) { throw new Error(dire(e)); }
    return new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('Liaison impossible entre les deux PC. Un pare-feu ou le réseau la bloque peut-être.')), 20000); this.pair.on('error', e => { clearTimeout(t); ko(new Error(dire(e))); }); this.brancher(this.pair.connect(PREFIXE + c, { reliable: true, serialization: 'json' }), l => { clearTimeout(t); ok(l); }); });
  }
  ouvrir(id) { return new Promise((ok, ko) => { const P = this.pair = id ? new Peer(id, reglage()) : new Peer(reglage()), t = setTimeout(() => ko({ type: 'network' }), 12000); P.on('open', () => { clearTimeout(t); ok(); }); P.on('error', e => { clearTimeout(t); ko(e); }); P.on('disconnected', () => { if (!this.fini) setTimeout(() => { if (!this.fini && P.disconnected && !P.destroyed) P.reconnect(); }, 3000); }); }); }
  brancher(x, pret) {
    const l = { x, vu: performance.now() }; x.on('open', () => {
      l.v = x.peerConnection.createDataChannel('vite', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); l.v.onmessage = e => { try { this.recu(l, JSON.parse(e.data)); } catch { } };
      this.liens.add(l); pret?.(l); this.on.ouvert?.(l); });
    x.on('data', m => this.recu(l, m)); x.on('close', () => this.couper(l, 'La connexion a été coupée.')); x.on('error', () => this.couper(l, 'La connexion a été coupée.'));
  }
  recu(l, m) { l.vu = performance.now(); if (m && typeof m === 'object' && typeof m.t === 'string' && m.t !== '·' && !this.fini) this.on.message(l, m); }
  envoyer(l, m) { if (this.liens.has(l) && l.x.open) l.x.send(m); }
  vite(l, m) { if (l.v?.readyState === 'open' && l.v.bufferedAmount < 60000) l.v.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  veiller() { const t = performance.now(); if (t - (this.t0 || t) > 6000) for (const l of this.liens) l.vu = t; this.t0 = t; /* PC sorti de veille */ for (const l of [...this.liens]) { this.envoyer(l, { t: '·' }); if (t - l.vu > SILENCE) this.couper(l, 'Le joueur ne répond plus.'); } }
  couper(l, raison) { if (!this.liens.delete(l)) return; this.on.ferme?.(l, raison); setTimeout(() => { try { l.x.close(); } catch { } }, 300); }
  fermer() { this.fini = true; clearInterval(this.garde); const P = this.pair; setTimeout(() => P?.destroy(), 400); this.liens.clear(); }
}
