// Les écrans autour du jeu : titre, choix du grimpeur, choix du mur, pause, fin de mur.
// Ce qui est gardé sur le téléphone (localStorage, clés qui commencent par « grimpette. ») :
// les murs ouverts, les étoiles gagnées, le grimpeur choisi. Rien n'est envoyé nulle part.

import { Jeu } from './jeu.js';
import { MURS } from './murs.js';
import { COULEURS, dessinerGrimpeur, poseSuspendu } from './dessin.js';

const $ = (id) => document.getElementById(id);

const CLE_PROGRES = 'grimpette.progres';
const CLE_PERSO = 'grimpette.perso';
const NOMS_CASQUES = { corail: 'rouge', soleil: 'jaune', menthe: 'vert', ciel: 'bleu', lilas: 'violet', rose: 'rose' };

function lire(cle) {
  try {
    return JSON.parse(localStorage.getItem(cle));
  } catch {
    return null;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // stockage plein ou interdit (navigation privée) : le jeu marche quand même
  }
}

function chargerProgres() {
  const p = lire(CLE_PROGRES) || {};
  const ouverts = Number.isInteger(p.ouverts) ? Math.max(1, Math.min(MURS.length, p.ouverts)) : 1;
  const etoiles = MURS.map((_, i) => {
    const n = Array.isArray(p.etoiles) ? p.etoiles[i] : 0;
    return Number.isInteger(n) ? Math.max(0, Math.min(3, n)) : 0;
  });
  return { ouverts, etoiles };
}

function chargerPerso() {
  const p = lire(CLE_PERSO) || {};
  return {
    genre: p.genre === 'grimpeuse' ? 'grimpeuse' : 'grimpeur',
    casque: COULEURS[p.casque] ? p.casque : 'corail',
    choisi: p.choisi === true,
  };
}

const progres = chargerProgres();
const perso = chargerPerso();
let murEnCours = Math.max(0, progres.ouverts - 1);
let persoPremier = false;
let actionsFin = [];
let minuteAide = 0;

const canvas = $('mur');
const jeu = new Jeu(canvas, {
  coeurs: majCoeurs,
  etoiles: majEtoiles,
  progres: majProgres,
  fin: finDuMur,
});
jeu.perso = perso;
jeu.decor(murEnCours);

// ——— outils ———

function icone(id, classe) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  if (classe) svg.setAttribute('class', classe);
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte != null) e.textContent = texte;
  return e;
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

const ECRANS = ['titre', 'perso', 'murs', 'pause', 'fin'];

// On ne déplace le focus que pour qui joue au clavier (sinon un cadre jaune apparaît sur le téléphone).
let clavier = false;
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Tab' || ev.key === 'Enter' || ev.key === ' ' || ev.key.startsWith('Arrow')) clavier = true;
}, true);
document.addEventListener('pointerdown', () => {
  clavier = false;
}, true);

// montrer(null) = la partie, sans menu par-dessus
function montrer(id) {
  for (const e of ECRANS) $(e).hidden = e !== id;
  const enJeu = id === null;
  $('hud').hidden = !(enJeu || id === 'pause');
  $('piste').hidden = !enJeu;
  $('aide').hidden = !enJeu;
  if (id && clavier) {
    const premier = $(id).querySelector('button:not([aria-disabled="true"])');
    if (premier) premier.focus({ preventScroll: true });
  }
}

// ——— titre ———

function majTitre() {
  $('b-perso').textContent = perso.genre === 'grimpeuse' ? 'Ma grimpeuse' : 'Mon grimpeur';
}

$('b-jouer').addEventListener('click', () => {
  if (!perso.choisi) ouvrirPerso(true);
  else ouvrirMurs();
});
$('b-perso').addEventListener('click', () => ouvrirPerso(false));

// ——— choix du grimpeur ———

const genres = [...document.querySelectorAll('.genre')];
const boiteCasques = $('casques');

for (const [cle, hex] of Object.entries(COULEURS)) {
  const b = el('button', 'casque');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-label', `Casque ${NOMS_CASQUES[cle]}`);
  b.dataset.casque = cle;
  b.style.setProperty('--c', hex);
  b.addEventListener('click', () => {
    perso.casque = cle;
    dessinerChoix();
  });
  boiteCasques.append(b);
}

for (const b of genres) {
  b.addEventListener('click', () => {
    perso.genre = b.dataset.genre;
    dessinerChoix();
  });
}

function apercu(c, p) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth || 130;
  const h = c.clientHeight || 150;
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  dessinerGrimpeur(ctx, w / 2, h * 0.53, Math.min(w, h) / 118, p, poseSuspendu(0.3));
}

function dessinerChoix() {
  for (const b of genres) {
    b.setAttribute('aria-checked', String(b.dataset.genre === perso.genre));
    apercu(b.querySelector('canvas'), { genre: b.dataset.genre, casque: perso.casque });
  }
  for (const b of boiteCasques.children) b.setAttribute('aria-checked', String(b.dataset.casque === perso.casque));
}

function ouvrirPerso(premier) {
  persoPremier = premier;
  $('b-perso-ok').textContent = premier ? "C'est parti !" : "C'est bon";
  montrer('perso');
  dessinerChoix();
}

$('b-perso-ok').addEventListener('click', () => {
  perso.choisi = true;
  ecrire(CLE_PERSO, perso);
  majTitre();
  if (persoPremier) ouvrirMurs();
  else montrer('titre');
});

// ——— choix du mur ———

function construireListe() {
  const ol = $('liste-murs');
  ol.textContent = '';
  MURS.forEach((m, i) => {
    const ouvert = i < progres.ouverts;
    const n = progres.etoiles[i];
    const b = el('button', 'tag');
    b.type = 'button';
    b.style.setProperty('--ruban', COULEURS[m.voies[0]]);
    const num = el('span', 'num');
    if (ouvert) num.textContent = String(i + 1);
    else num.append(icone('i-cadenas'));
    const texte = el('span', 'texte');
    texte.append(el('span', 'nom', m.nom), el('span', 'sous', ouvert ? m.sous : `Termine le mur ${i} pour l'ouvrir`));
    b.append(num, texte);
    if (ouvert) {
      const et = el('span', 'mini-etoiles');
      for (let k = 0; k < 3; k++) et.append(icone('i-etoile', k < n ? 'pleine' : 'vide'));
      b.append(et);
      b.setAttribute('aria-label', `Mur ${i + 1}, ${m.nom}, ${pluriel(n, 'étoile')} sur 3`);
    } else {
      b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-label', `Mur ${i + 1}, ${m.nom}, pas encore ouvert`);
    }
    b.addEventListener('click', () => {
      if (!ouvert) {
        b.classList.remove('secoue');
        void b.offsetWidth;
        b.classList.add('secoue');
        return;
      }
      lancer(i);
    });
    const li = el('li');
    li.append(b);
    ol.append(li);
  });
}

function ouvrirMurs() {
  construireListe();
  montrer('murs');
}

$('b-murs-retour').addEventListener('click', () => montrer('titre'));

function retourMurs() {
  jeu.decor(murEnCours);
  ouvrirMurs();
}

// ——— la partie ———

function lancer(i) {
  murEnCours = i;
  montrer(null);
  jeu.v.hautHUD = $('hud').getBoundingClientRect().bottom + 6;
  $('tete').style.setProperty('--casque', COULEURS[perso.casque]);
  const aide = $('aide-texte');
  clearTimeout(minuteAide);
  aide.classList.remove('efface');
  aide.hidden = i > 1;
  if (i <= 1) minuteAide = setTimeout(() => aide.classList.add('efface'), 5000);
  jeu.demarrer(i);
}

function majCoeurs(n, perdu) {
  const coeurs = [...$('vies').querySelectorAll('svg')];
  coeurs.forEach((c, k) => {
    const etaitPlein = !c.classList.contains('perdu');
    const plein = k < n;
    c.classList.toggle('perdu', !plein);
    if (perdu && etaitPlein && !plein) {
      c.classList.remove('tombe');
      void c.getBoundingClientRect();
      c.classList.add('tombe');
    }
  });
  $('vies').setAttribute('aria-label', pluriel(Math.max(0, n), 'cœur'));
}

function majEtoiles(n) {
  const et = [...$('etoiles-hud').querySelectorAll('svg')];
  et.forEach((s, k) => s.setAttribute('class', k < n ? 'pleine' : 'vide'));
  $('etoiles-hud').setAttribute('aria-label', `${pluriel(n, 'étoile')} sur 3`);
}

function majProgres(p) {
  $('tete').style.top = `${(1 - p) * 100}%`;
}

function mettrePause() {
  if (jeu.mode !== 'jeu') return;
  jeu.pause();
  montrer('pause');
}

function continuer() {
  montrer(null);
  jeu.reprendre();
}

$('b-pause').addEventListener('click', mettrePause);
$('b-continuer').addEventListener('click', continuer);
$('b-recommencer').addEventListener('click', () => lancer(murEnCours));
$('b-quitter').addEventListener('click', retourMurs);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) mettrePause();
});

function appui(dir) {
  const pad = $(dir < 0 ? 'pad-g' : 'pad-d');
  pad.classList.add('appui');
  clearTimeout(pad.minute);
  pad.minute = setTimeout(() => pad.classList.remove('appui'), 130);
}

canvas.addEventListener('pointerdown', (ev) => {
  if (jeu.mode !== 'jeu') return;
  ev.preventDefault();
  const dir = ev.clientX < window.innerWidth / 2 ? -1 : 1;
  if (jeu.bouger(dir)) appui(dir);
});
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

document.addEventListener('keydown', (ev) => {
  if (jeu.mode === 'jeu') {
    if (['ArrowLeft', 'q', 'Q', 'a', 'A'].includes(ev.key)) {
      ev.preventDefault();
      if (jeu.bouger(-1)) appui(-1);
    } else if (['ArrowRight', 'd', 'D'].includes(ev.key)) {
      ev.preventDefault();
      if (jeu.bouger(1)) appui(1);
    } else if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') {
      mettrePause();
    }
  } else if (jeu.mode === 'pause' && ev.key === 'Escape') {
    continuer();
  }
});

// ——— fin de mur ———

function finDuMur(r) {
  const i = r.i;
  const dernier = i === MURS.length - 1;
  if (r.gagne) {
    progres.etoiles[i] = Math.max(progres.etoiles[i], r.etoiles);
    progres.ouverts = Math.max(progres.ouverts, Math.min(MURS.length, i + 2));
    ecrire(CLE_PROGRES, progres);
  }

  const boite = $('fin-etoiles');
  boite.textContent = '';
  let titre;
  let texte;
  if (r.gagne) {
    for (let k = 0; k < 3; k++) boite.append(icone('i-etoile', k < r.etoiles ? 'pleine' : 'vide'));
    boite.setAttribute('role', 'img');
    boite.setAttribute('aria-label', `${pluriel(r.etoiles, 'étoile')} sur 3`);
    titre = dernier ? 'Tu as grimpé les 6 murs !' : 'Tout en haut !';
    if (r.etoiles === 3) texte = 'Toutes les étoiles, bravo !';
    else if (r.etoiles === 0) texte = "Pas d'étoile cette fois. Tu les as vues ?";
    else texte = `Tu as attrapé ${pluriel(r.etoiles, 'étoile')} sur 3.`;
    if (dernier) texte = `${perso.genre === 'grimpeuse' ? 'Bravo championne !' : 'Bravo champion !'} ${texte}`;
  } else {
    boite.removeAttribute('role');
    boite.removeAttribute('aria-label');
    titre = 'Oups, plus de cœurs !';
    texte = r.progres > 0.66 ? 'Tu y étais presque !' : 'Pas grave, on recommence ?';
  }
  $('t-fin').textContent = titre;
  $('fin-texte').textContent = texte;

  if (r.gagne && !dernier) {
    actionsFin = [['Mur suivant', () => lancer(i + 1)], ['Rejouer', () => lancer(i)], ['Changer de mur', retourMurs]];
  } else if (r.gagne) {
    actionsFin = [['Rejouer', () => lancer(i)], ['Changer de mur', retourMurs]];
  } else {
    actionsFin = [['Réessayer', () => lancer(i)], ['Changer de mur', retourMurs]];
  }
  ['b-fin-1', 'b-fin-2', 'b-fin-3'].forEach((id, k) => {
    const b = $(id);
    b.hidden = !actionsFin[k];
    if (actionsFin[k]) b.textContent = actionsFin[k][0];
  });
  montrer('fin');
}

['b-fin-1', 'b-fin-2', 'b-fin-3'].forEach((id, k) => {
  $(id).addEventListener('click', () => actionsFin[k] && actionsFin[k][1]());
});

// ——— départ ———

majTitre();
montrer('titre');

// Pour les essais automatiques (tools/essai.py) seulement : ouvrir le jeu avec #essai à la fin de l'adresse.
if (window.location.hash === '#essai') window.grimpetteEssai = { jeu, lancer };
if (document.fonts && document.fonts.load) document.fonts.load('700 20px Poppins').catch(() => {});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
