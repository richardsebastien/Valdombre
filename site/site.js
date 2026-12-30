// Coordonnées des phares : celles de src/world.js, sur une île de 4096 m de côté.
const lights = [
  { img: 'givre', short: 'Givre', name: 'Phare du Givre', place: 'Toundra du Long Silence', x: 60, z: -1200, gift: ['Souffle du nord.', 'Votre endurance augmente de 60.'] },
  { img: 'racines', short: 'Racines', name: 'Phare des Racines', place: 'Forêt d’Émeraude', x: -1080, z: 60, gift: ['Cœur de sève.', 'Votre vie augmente de 40.'] },
  { img: 'dunes', short: 'Dunes', name: 'Phare des Dunes', place: 'Désert de Cendrambre', x: 1100, z: 120, gift: ['Flèche ardente.', 'Un tir chargé à fond explose.'] },
  { img: 'feuilles', short: 'Feuilles Mortes', name: 'Phare des Feuilles Mortes', place: 'Bois d’Automne', x: -800, z: 1000, gift: ['Pas de feuille.', 'Un second saut, en l’air.'] },
  { img: 'levant', short: 'Levant', name: 'Phare du Levant', place: 'Prairies du Levant', x: 720, z: 980, gift: ['Triple trait.', 'Chaque tir lance trois flèches.'] },
];
const $ = id => document.getElementById(id);
const pins = lights.map(l => {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.left = (l.x + 2048) / 40.96 + '%';
  b.style.top = (l.z + 2048) / 40.96 + '%';
  b.setAttribute('aria-label', l.name);
  b.append(document.createElement('i'), l.short);
  b.onclick = () => show(l);
  $('pins').append(b);
  return b;
});
function show(l) {
  pins.forEach((b, i) => b.setAttribute('aria-pressed', lights[i] === l));
  $('rimg').src = `img/${l.img}.webp`;
  $('rimg').alt = l.name;
  $('rname').textContent = l.name;
  $('rplace').textContent = l.place;
  const b = document.createElement('b');
  b.textContent = l.gift[0];
  $('rgift').replaceChildren(b, ' ' + l.gift[1]);
}
show(lights[4]);

// Bande-annonce : le lecteur YouTube n'est chargé qu'au clic. Sans JavaScript, le lien ouvre YouTube.
const film = document.querySelector('.screen');
film.querySelector('a').onclick = e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const f = document.createElement('iframe');
  f.src = 'https://www.youtube-nocookie.com/embed/Fk8eH6V56tc?autoplay=1&rel=0&hl=fr';
  f.title = 'Bande-annonce de Valdombre';
  f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.allowFullscreen = true;
  film.replaceChildren(f);
  f.focus();
};

document.querySelectorAll(/Windows/.test(navigator.userAgent) ? '.win' : '.notwin').forEach(p => p.hidden = false);
