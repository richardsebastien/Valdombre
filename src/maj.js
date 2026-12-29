// Encart de mise à jour du menu (le travail se fait dans app/maj.js)
import { version } from '../package.json';
import { $ } from './ui.js';
const mo = n => Math.round(n / 1e6) + ' Mo';
export function initMaj({ enJeu, sauver, prevenir }) {
  const M = window.miseAJour; if (!M) { $('ver').textContent = 'Version ' + version; return; } /* Microsoft Store : c'est lui qui met à jour */ let demande = false, avant = '';
  const voir = e => {
    $('ver').textContent = 'Version ' + e.version + (e.verif === false ? ' (mises à jour non vérifiées)' : ''); const T = { dispo: [`Version ${e.nouvelle} disponible`, `${mo(e.taille)} à télécharger. Vos parties sont conservées.`, 'Mettre à jour'], telechargement: [`Téléchargement de la version ${e.nouvelle}`, `${mo(e.recu)} sur ${mo(e.taille)}`, 'Annuler'], preparation: ['Vérification du fichier', 'Encore quelques secondes.', ''], prete: [`Version ${e.nouvelle} prête`, 'Le jeu se ferme, s’installe et redémarre seul.', 'Installer et redémarrer'], installation: ['Installation', 'Le jeu va redémarrer.', ''], faite: ['Mise à jour réussie', `Vous jouez à la version ${e.version}.`, ''], erreur: ['La mise à jour n’a pas abouti', e.message, e.nouvelle ? 'Réessayer' : ''] }[e.phase];
    $('maj').hidden = !T; if (!T) return; $('majt').textContent = T[0]; $('majs').textContent = T[1]; $('majo').textContent = T[2]; $('majo').hidden = !T[2]; $('majb').hidden = e.phase !== 'telechargement'; $('majf').style.width = (e.taille ? e.recu / e.taille * 100 : 0) + '%';
    if (e.phase === 'prete' && avant !== 'prete') { if (demande && !enJeu()) M.installer(); else prevenir(); } avant = e.phase;
  };
  $('majo').onclick = () => { if (avant === 'telechargement') M.annuler(); else if (avant === 'prete') { sauver(); M.installer(); } else { demande = true; M.telecharger(); } };
  M.surEtat(voir); M.etat().then(voir);
}
