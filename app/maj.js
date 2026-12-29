// Mise à jour intégrée.
// 1. Le jeu compare sa version à la dernière publiée (site du jeu, ou GitHub en secours).
// 2. À la demande du joueur, il télécharge le ZIP, vérifie taille et empreinte SHA-256, puis l'extrait à part.
// 3. Il lance la nouvelle version en mode « --appliquer » et se ferme. Celle-ci met l'ancienne de côté, se copie à sa place
//    et la relance ; au moindre échec, l'ancienne est remise en place. Les sauvegardes sont ailleurs et ne bougent pas.
const { app, BrowserWindow, ipcMain, net, session } = require('electron');
const fs = require('original-fs'), path = require('path'), { spawn, execFile } = require('child_process'), { createHash } = require('crypto');
const API = 'https://api.github.com/repos/richardsebastien/Valdombre/releases/latest';
const SITE = 'https://richardsebastien.github.io/Valdombre/version.json';
const SOURCE = 'https://github.com/richardsebastien/Valdombre/releases/download/';
const EXE = 'Valdombre.exe', COTE = '.ancienne-version', dormir = ms => new Promise(r => setTimeout(r, ms));
const jeu = path.dirname(process.execPath), dossier = () => path.join(app.getPath('userData'), 'maj');
const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const nums = v => String(v).split('.').map(Number), plusRecente = (a, b) => { const x = nums(a), y = nums(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const effacer = p => fs.promises.rm(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });

const liste = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? liste(path.join(d, f.name)).map(([n, t]) => [f.name + '/' + n, t]) : [[f.name, fs.statSync(path.join(d, f.name)).size]]);
// Vrai si une installation tourne en ce moment : relancer l'ancien jeu à cet instant abîmerait la copie
const enCours = () => { try { const f = path.join(dossier(), 'en-cours'); if (Date.now() - fs.statSync(f).mtimeMs > 180000) return false; process.kill(+fs.readFileSync(f, 'utf8'), 0); return true; } catch { return false; } };

const etat = { version: app.getVersion(), phase: 'rien', nouvelle: null, taille: 0, recu: 0, message: '', verif: null };
let cible = null, stop = null, annule = false;
const dire = o => { Object.assign(etat, o); for (const w of BrowserWindow.getAllWindows()) w.webContents.send('maj:etat', etat); };
class Souci extends Error {} // message destiné au joueur

// Dernière version : le site d'abord, car GitHub limite les demandes à 60 par heure et par connexion ; GitHub en secours
const lire = async (url, o = {}) => { const r = await net.fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000), ...o }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const valide = (v, taille, sha) => { if (!/^\d+\.\d+\.\d+$/.test(v) || !Number.isInteger(taille) || taille < 1e6 || taille > 2e9 || !/^[0-9a-f]{64}$/.test(sha)) throw new Error('réponse inattendue'); return { v, taille, sha, url: `${SOURCE}v${v}/Valdombre-${v}-windows.zip` }; }; // l'adresse n'est jamais lue dans la réponse
const surSite = async () => { const d = await lire(SITE); return valide(d.version, d.taille, d.sha256); };
const surGitHub = async () => { const d = await lire(API, { headers: { Accept: 'application/vnd.github+json' } }), v = String(d.tag_name).replace(/^v/, ''), a = (d.assets || []).find(a => a.name === `Valdombre-${v}-windows.zip`); return valide(v, a?.size, String(a?.digest).replace(/^sha256:/, '')); };
let vu = 0; // une recherche toutes les deux minutes au plus : à chaque ouverture du menu, sans fermer le jeu
async function chercher() { if (Date.now() - vu < 15000) return; vu = Date.now();
  let c; for (const f of [surSite, surGitHub]) try { c = await f(); break; } catch { } if (!c) return dire({ verif: false }); dire({ verif: true });
  if (!['rien', 'dispo', 'faite'].includes(etat.phase)) return; // un téléchargement a commencé entre-temps
  if (plusRecente(c.v, app.getVersion())) { cible = c; dire({ phase: 'dispo', nouvelle: c.v, taille: c.taille }); }
}

async function telecharger() {
  if (!cible || !['dispo', 'erreur'].includes(etat.phase)) return; annule = false; const D = dossier(), zip = path.join(D, 'maj.zip'), { v, url, taille, sha } = cible; dire({ phase: 'telechargement', recu: 0, message: '' });
  try {
    try { const t = path.join(jeu, '.essai-ecriture'); fs.writeFileSync(t, ''); fs.rmSync(t); } catch { throw new Souci('Windows protège le dossier du jeu. Déplacez-le, par exemple dans Documents, puis réessayez.'); }
    await effacer(D); fs.mkdirSync(D, { recursive: true });
    for (const p of [D, jeu]) { const s = await fs.promises.statfs(p); if (s.bavail * s.bsize < taille * 4) throw new Souci(`Espace disque insuffisant : libérez environ ${String(Math.ceil(taille * 4 / 1e8) / 10).replace('.', ',')} Go.`); }
    stop = new AbortController(); let garde; const veille = () => { clearTimeout(garde); garde = setTimeout(() => stop.abort(), 30000); }; veille(); // coupe après 30 s sans données
    const h = createHash('sha256'), f = await fs.promises.open(zip, 'w'); let n = 0, t = 0;
    try { const r = await net.fetch(url, { cache: 'no-store', signal: stop.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); for await (const c of r.body) { veille(); n += c.length; if (n > taille) break; h.update(c); await f.write(c); if (Date.now() - t > 120) { t = Date.now(); dire({ recu: n }); } } } finally { clearTimeout(garde); await f.close(); }
    if (n !== taille || h.digest('hex') !== sha) throw new Souci('Le fichier reçu est incomplet ou abîmé. Réessayez.');
    dire({ phase: 'preparation', recu: n }); await new Promise((ok, ko) => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-x', '-f', 'maj.zip'], { cwd: D, windowsHide: true }, e => e ? ko(e) : ok()));
    const N = path.join(D, 'Valdombre'), p = JSON.parse(fs.readFileSync(path.join(N, 'resources/app/package.json'), 'utf8')); if (p.version !== v || !fs.existsSync(path.join(N, EXE))) throw new Souci('Le contenu de la mise à jour est inattendu. Rien n’a été modifié.');
    await effacer(zip); if (annule) throw new Error('annulé'); dire({ phase: 'prete' });
  } catch (e) { await effacer(D).catch(() => {}); if (annule) dire({ phase: 'dispo', recu: 0 }); else dire({ phase: 'erreur', message: e instanceof Souci ? e.message : 'Le téléchargement a échoué. Vérifiez votre connexion, puis réessayez.' }); }
}

async function installer() {
  if (etat.phase !== 'prete') return; dire({ phase: 'installation' }); session.defaultSession.flushStorageData();
  const c = spawn(path.join(dossier(), 'Valdombre', EXE), [`--appliquer=${jeu}`, `--attendre=${process.pid}`, `--depuis=${app.getVersion()}`, `--maj=${dossier()}`], { detached: true, stdio: 'ignore', cwd: dossier() });
  c.on('error', () => dire({ phase: 'erreur', message: 'La mise à jour n’a pas pu démarrer. Votre version actuelle est intacte.' })); c.on('spawn', () => { c.unref(); setTimeout(() => app.quit(), 300); });
}

// ---- Dans la nouvelle version, lancée depuis le dossier temporaire
async function appliquer(but) {
  await app.whenReady(); const w = new BrowserWindow({ width: 440, height: 170, frame: false, resizable: false, backgroundColor: '#10181c', title: 'Valdombre', webPreferences: { sandbox: true } }); w.loadFile(path.join(__dirname, 'maj.html'));
  const cote = path.join(but, COTE), deplaces = [], poses = []; let echec = '';
  const tenace = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 50 || !['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) throw e; await dormir(300); } }; // fichiers encore tenus par l'ancienne version ou un antivirus
  const verrou = path.join(arg('maj') || path.dirname(jeu), 'en-cours');
  try {
    fs.writeFileSync(verrou, String(process.pid)); const attendu = liste(jeu); if (!fs.existsSync(path.join(but, EXE)) || !fs.existsSync(path.join(but, 'resources/app/package.json'))) throw new Error('dossier du jeu introuvable');
    const pid = +arg('attendre'); for (let i = 0; pid && i < 120; i++) { try { process.kill(pid, 0); } catch { break; } await dormir(250); }
    await effacer(cote); fs.mkdirSync(cote);
    for (const f of fs.readdirSync(jeu)) if (fs.existsSync(path.join(but, f))) { await tenace(() => fs.promises.rename(path.join(but, f), path.join(cote, f))); deplaces.push(f); }
    for (const f of fs.readdirSync(jeu)) { poses.push(f); await fs.promises.cp(path.join(jeu, f), path.join(but, f), { recursive: true }); }
    for (const [f, t] of attendu) if (fs.statSync(path.join(but, f)).size !== t) throw new Error('copie incomplète : ' + f);
  } catch (e) {
    echec = String(e.code || e.message); for (const f of poses) await effacer(path.join(but, f)).catch(() => {});
    for (const f of deplaces) await tenace(() => fs.promises.rename(path.join(cote, f), path.join(but, f))).catch(() => {}); if (fs.existsSync(cote) && !fs.readdirSync(cote).length) fs.rmdirSync(cote);
  }
  fs.rmSync(verrou, { force: true });
  const c = spawn(path.join(but, EXE), [echec ? `--maj-echec=${echec}` : `--maj-faite=${arg('depuis') || ''}`], { detached: true, stdio: 'ignore', cwd: but }); c.on('error', () => app.quit()); c.on('spawn', () => { c.unref(); setTimeout(() => app.quit(), 400); });
}

function preparer() { // au démarrage normal du jeu
  ipcMain.handle('maj:etat', () => etat); ipcMain.handle('maj:chercher', () => { if (!app.isPackaged || Date.now() - vu < 120000 || !['rien', 'dispo', 'faite'].includes(etat.phase)) return; chercher().catch(() => {}); }); ipcMain.handle('maj:telecharger', telecharger); ipcMain.handle('maj:installer', installer); ipcMain.handle('maj:annuler', () => { if (etat.phase === 'telechargement') { annule = true; stop?.abort(); } });
  if (!app.isPackaged) return; if (arg('maj-faite') !== undefined) dire({ phase: 'faite' }); if (arg('maj-echec') !== undefined) dire({ phase: 'erreur', message: 'L’installation a échoué. Votre version actuelle est intacte.' });
  const apres = arg('maj-faite') !== undefined || arg('maj-echec') !== undefined;
  setTimeout(async () => { if (etat.phase === 'telechargement') return; await effacer(dossier()).catch(() => {}); if (fs.existsSync(path.join(jeu, EXE))) await effacer(path.join(jeu, COTE)).catch(() => {}); if (!apres) chercher().catch(() => {}); }, apres ? 3500 : 0);
}
module.exports = { preparer, appliquer, enCours, but: arg('appliquer'), profil: arg('maj') };
