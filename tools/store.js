// Paquet MSIX pour le Microsoft Store, à partir du dossier Valdombre/ (npm run dist), qui n'est pas modifié.
// Crée store/sortie/contenu/ (le paquet déplié, pour les essais) et store/sortie/Valdombre-x.y.z-store.msix. N'envoie rien.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process'), { createHash } = require('crypto');
const root = path.join(__dirname, '..'), jeu = path.join(root, 'Valdombre'), sortie = path.join(root, 'store/sortie'), D = path.join(sortie, 'contenu');
const lire = f => JSON.parse(fs.readFileSync(f, 'utf8')), stop = m => { console.error('Paquet non créé. ' + m); process.exit(1); };

const { version } = require('../package.json'), pj = path.join(jeu, 'resources/app/package.json');
if (!fs.existsSync(path.join(jeu, 'Valdombre.exe')) || !fs.existsSync(pj)) stop('Dossier Valdombre/ absent ou incomplet : lancer d’abord « npm run dist ».');
if (lire(pj).version !== version) stop(`Le dossier Valdombre/ contient la version ${lire(pj).version}, pas la ${version} : le supprimer, puis lancer « npm run dist ».`);
if (!/^[1-9]\d*\.\d+\.\d+$/.test(version) || version.split('.').some(n => +n > 65535)) stop(`Le Store refuse le numéro de version ${version}.`);

// Identité donnée par l'Espace partenaires (page « Identité du produit »), gardée hors de git
const perso = path.join(root, 'store/identite.json'), fictive = !fs.existsSync(perso), id = lire(fictive ? path.join(root, 'store/identite.exemple.json') : perso);
for (const k of ['nom', 'editeur', 'editeurAffiche', 'titre']) if (typeof id[k] !== 'string' || !id[k].trim()) stop(`store/identite.json : « ${k} » manque.`);
if (!/^[-.A-Za-z0-9]{3,50}$/.test(id.nom)) stop('store/identite.json : « nom » compte de 3 à 50 lettres, chiffres, points ou tirets.');
if (!/^CN=.+/.test(id.editeur)) stop('store/identite.json : « editeur » commence par « CN= ».');

// Contenu : le jeu sans sa mise à jour intégrée, et la marque lue par app/boutique.js
// Renommer d'abord : si le jeu ou Windows tient encore ce dossier, l'échec laisse tout en place, au lieu d'un dossier à moitié effacé
const vieux = sortie + '.ancien'; try { fs.rmSync(vieux, { recursive: true, force: true }); if (fs.existsSync(sortie)) fs.renameSync(sortie, vieux); fs.rmSync(vieux, { recursive: true, force: true }); } catch (e) { stop(`${sortie} est utilisé (${e.code}). Fermer le jeu et désinstaller la version d’essai ; Windows peut garder ce dossier quelques minutes de plus.`); }
fs.mkdirSync(sortie, { recursive: true }); fs.cpSync(jeu, D, { recursive: true });
for (const f of ['maj.js', 'maj.html']) fs.rmSync(path.join(D, 'resources/app', f));
fs.writeFileSync(path.join(D, 'resources/app/package.json'), JSON.stringify({ ...lire(pj), boutique: true }));

// Icônes : la plus grande image de valdombre.ico (BGRA, lignes de bas en haut), réduite par moyenne puis centrée
const ico = fs.readFileSync(path.join(root, 'assets/valdombre.ico')), T = 256, src = (() => { for (let i = 0; i < ico.readUInt16LE(4); i++) { const o = 6 + 16 * i, p = ico.readUInt32LE(o + 12); if (!ico[o] && ico.readUInt32LE(p) === 40 && ico.readUInt16LE(p + 14) === 32) return p + 40; } stop('assets/valdombre.ico : image de 256 pixels en 32 bits absente.'); })();
function reduire(n) { // moyenne pondérée par la surface et l'opacité
  const out = Buffer.alloc(n * n * 4), k = T / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = [0, 0, 0]; let a = 0, w = 0; for (let j = Math.floor(y * k); j < Math.min(T, (y + 1) * k); j++) for (let i = Math.floor(x * k); i < Math.min(T, (x + 1) * k); i++) { const q = (Math.min(j + 1, (y + 1) * k) - Math.max(j, y * k)) * (Math.min(i + 1, (x + 1) * k) - Math.max(i, x * k)), p = src + ((T - 1 - j) * T + i) * 4, o = ico[p + 3] * q; w += q; a += o; for (let c = 0; c < 3; c++) s[c] += ico[p + 2 - c] * o; }
    const p = (y * n + x) * 4; for (let c = 0; c < 3; c++) out[p + c] = a ? Math.round(s[c] / a) : 0; out[p + 3] = Math.round(a / w);
  } return out;
}
const crc = b => { let c = -1; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const bloc = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
function icone(nom, l, h, n) { // logo de n pixels au centre d'une image transparente de l × h
  const g = reduire(n), brut = Buffer.alloc((l * 4 + 1) * h), x = (l - n) >> 1, y = (h - n) >> 1; for (let i = 0; i < n; i++) g.copy(brut, (y + i) * (l * 4 + 1) + 1 + x * 4, i * n * 4, (i + 1) * n * 4);
  const e = Buffer.alloc(13); e.writeUInt32BE(l, 0); e.writeUInt32BE(h, 4); e[8] = 8; e[9] = 6; fs.writeFileSync(path.join(D, 'icones', nom + '.png'), Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloc('IHDR', e), bloc('IDAT', zlib.deflateSync(brut, { level: 9 })), bloc('IEND', Buffer.alloc(0))]));
}
fs.mkdirSync(path.join(D, 'icones')); icone('Boutique', 50, 50, 50); icone('Carre44', 44, 44, 44); icone('Carre150', 150, 150, 100); icone('Large310x150', 310, 150, 100);

// Manifeste. Windows 10 1903 au minimum : avant, Windows traite autrement le dossier AppData (voir app/boutique.js)
const x = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`), manifeste = path.join(D, 'AppxManifest.xml');
fs.writeFileSync(manifeste, `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" IgnorableNamespaces="uap rescap">
  <Identity Name="${x(id.nom)}" Publisher="${x(id.editeur)}" Version="${version}.0" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>${x(id.titre)}</DisplayName>
    <PublisherDisplayName>${x(id.editeurAffiche)}</PublisherDisplayName>
    <Logo>icones\\Boutique.png</Logo>
  </Properties>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.18362.0" MaxVersionTested="10.0.26100.0" /></Dependencies>
  <Resources><Resource Language="fr-FR" /></Resources>
  <Applications>
    <Application Id="Valdombre" Executable="Valdombre.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="${x(id.titre)}" Description="Exploration et combat dans une île ouverte" BackgroundColor="transparent" Square150x150Logo="icones\\Carre150.png" Square44x44Logo="icones\\Carre44.png">
        <uap:DefaultTile Wide310x150Logo="icones\\Large310x150.png" />
      </uap:VisualElements>
    </Application>
  </Applications>
  <Capabilities><rescap:Capability Name="runFullTrust" /></Capabilities>
</Package>
`);

// Assemblage
const TYPES = { '.png': 'image/png', '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.exe': 'application/x-msdownload', '.dll': 'application/x-msdownload' };
const liste = (d, r = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? liste(path.join(d, f.name), r + f.name + '\\') : [r + f.name]).filter(f => f !== 'AppxManifest.xml');
const L = path.join(sortie, 'liste.txt'), msix = path.join(sortie, `Valdombre-${version}-store.msix`);
fs.writeFileSync(L, liste(D).map(f => [f, TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', f.endsWith('.png') ? 0 : 1, path.join(D, f)].join('\t')).join('\r\n'));
try { console.log(execFileSync(path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'msix.ps1'), '-Liste', L, '-Manifeste', manifeste, '-Sortie', msix], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()); }
catch (e) { fs.rmSync(msix, { force: true }); stop(String(e.stderr || e.message)); }
fs.rmSync(L);
// Nom de famille du paquet : nom, puis 13 caractères tirés de l'éditeur. C'est aussi le dossier des données dans %LOCALAPPDATA%\Packages
const bits = [...createHash('sha256').update(id.editeur, 'utf16le').digest().subarray(0, 8)].map(v => v.toString(2).padStart(8, '0')).join('') + '0', famille = id.nom + '_' + bits.match(/.{5}/g).map(b => '0123456789abcdefghjkmnpqrstvwxyz'[parseInt(b, 2)]).join('');
console.log(`Prêt : ${msix} (${Math.round(fs.statSync(msix).size / 1e6)} Mo)\nFamille : ${famille}`);
if (fictive) console.log('Attention : store/identite.json absent, identité d’exemple. Ce paquet sert aux essais ; le Store le refuserait.');
