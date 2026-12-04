// Le jeu : un grimpeur monte tout seul sur trois voies ; on le fait changer de voie
// pour éviter ce qui tombe et ce qui est posé sur le mur. Trois cœurs par mur.

import { MURS, DEMI } from './murs.js';
import { hasard, entre, choisir } from './hasard.js';
import * as D from './dessin.js';

const mqSombre = window.matchMedia('(prefers-color-scheme: dark)');
const mqCalme = window.matchMedia('(prefers-reduced-motion: reduce)');

const AIE = ['Ouille !', 'Aïe !', 'Oups !'];
const BRAVO = ['Une étoile !', 'Super !', 'Bien joué !'];

function forme(r) {
  return Array.from({ length: 7 }, () => 0.78 + r() * 0.32);
}

const FORME_RONDE = [1, 0.95, 1, 0.92, 1, 0.96, 0.94];

// Le plan d'un mur (prises, volumes, choses posées, étoiles) est toujours le même :
// on peut apprendre « sa » voie, comme en vrai.
const plans = new Map();

export function construire(i) {
  if (plans.has(i)) return plans.get(i);
  const m = MURS[i];
  const r = hasard(4049 + i * 977);

  const prises = [];
  for (let c = 0; c < 3; c++) {
    let Y = 0.25 + r() * 0.35;
    let cote = r() < 0.5 ? -1 : 1;
    while (Y < m.hauteur + 0.2) {
      prises.push({ X: c + cote * (0.13 + r() * 0.08), Y, r: 0.15 + r() * 0.06, couleur: D.COULEURS[m.voies[c]], forme: forme(r), rot: r() * 6.28 });
      cote = -cote;
      Y += 0.68 + r() * 0.26;
    }
  }
  const autres = Object.keys(D.COULEURS).filter((k) => !m.voies.includes(k));
  for (let Y = 0.9; Y < m.hauteur; Y += 0.8 + r() * 0.9) {
    const X = choisir(r, [0.5, 1.5, -0.5, 2.5]) + (r() - 0.5) * 0.16;
    prises.push({ X, Y, r: 0.08 + r() * 0.05, couleur: D.COULEURS[choisir(r, autres)], forme: forme(r), rot: r() * 6.28 });
  }

  const volumes = [];
  for (let Y = 3 + r() * 2; Y < m.hauteur - 1.5; Y += 4.5 + r() * 4) {
    volumes.push({ X: choisir(r, [0.5, 1.5]), Y, l: 0.42 + r() * 0.2, h: 0.9 + r() * 0.6, type: r() < 0.5 ? 'tri' : 'losange' });
  }

  const obstacles = [];
  if (m.accroche.length) {
    let Y = 6 + r() * 2;
    while (Y < m.hauteur - 4) {
      const type = choisir(r, m.accroche);
      const col = Math.floor(r() * 3);
      const o = { type, col, Y, ph: r() * 6.28, demi: DEMI[type], sens: r() < 0.5 ? -1 : 1 };
      if (m.bouge.includes(type)) {
        o.col2 = col === 1 ? (r() < 0.5 ? 0 : 2) : 1;
        o.periode = 3.4 + r() * 1.6;
      }
      obstacles.push(o);
      Y += entre(r, m.ecart[0], m.ecart[1]);
    }
  }

  const bonus = [];
  const placer = (type, Y) => {
    const genes = new Set();
    for (const o of obstacles) {
      if (Math.abs(o.Y - Y) < 1.4) {
        genes.add(o.col);
        if (o.col2 != null) genes.add(o.col2);
      }
    }
    const libres = [0, 1, 2].filter((c) => !genes.has(c));
    bonus.push({ type, col: choisir(r, libres.length ? libres : [0, 1, 2]), Y });
  };
  for (const f of [0.27, 0.55, 0.83]) placer('etoile', f * m.hauteur);
  for (const f of m.coeurs) placer('coeur', f * m.hauteur);

  const plan = { i, mur: m, prises, volumes, obstacles, bonus };
  plans.set(i, plan);
  return plan;
}

export class Jeu {
  constructor(canvas, rappels) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.rappels = rappels;
    this.perso = { genre: 'grimpeur', casque: 'corail' };
    this.v = { hautHUD: 90 };
    this.redimensionner();
    window.addEventListener('resize', () => this.redimensionner());
    this.decor(0);
    this.avant = performance.now();
    const boucle = (t) => {
      this.image(t);
      requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
  }

  redimensionner() {
    const L = window.innerWidth;
    const H = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.c.width = Math.round(L * dpr);
    this.c.height = Math.round(H * dpr);
    const G = Math.min(L, 460);
    const colW = G / 3;
    const ppm = Math.max(36, H / 9.5);
    const taille = Math.min(colW * 0.92, ppm * 1.12);
    this.v = { L, H, dpr, G, ox: (L - G) / 2, colW, ppm, cy: H * 0.66, taille, s: taille / 100, camY: 0, dx: 0, dy: 0, hautHUD: this.v.hautHUD };
  }

  nouvelEtat(i) {
    const plan = construire(i);
    return {
      i, plan, mur: plan.mur,
      y: 0, col: 1, x: 1, penche: 0,
      coeurs: 3, invincible: 0, etoiles: 0,
      obstacles: plan.obstacles.map((o) => ({ ...o, x: o.col, Yv: o.Y, touche: false, fuite: 0, bele: false })),
      bonus: plan.bonus.map((b) => ({ ...b, pris: false })),
      objets: [], particules: [], bulles: [],
      t: 0, depart: 1.2, prochaine: 2.4, phase: 0,
      r: hasard((Date.now() ^ (i * 7919)) >>> 0),
      sommetT: 0, chuteT: 0, chuteY: 0, chuteV: 0,
      secousse: 0, visage: 'content', visageT: 0, progres: -1,
      issue: null,
    };
  }

  // Le mur affiché derrière les menus, avec le grimpeur qui se balance.
  decor(i) {
    this.mode = 'decor';
    this.e = this.nouvelEtat(i);
    this.e.y = 1.7;
  }

  demarrer(i) {
    this.e = this.nouvelEtat(i);
    this.mode = 'jeu';
    this.avant = performance.now();
    this.bulle('Allez !', 'coach', 1.7);
    this.rappels.coeurs(3, false);
    this.rappels.etoiles(0);
    this.rappels.progres(0);
  }

  pause() {
    if (this.mode === 'jeu') this.mode = 'pause';
  }

  reprendre() {
    if (this.mode === 'pause') {
      this.mode = 'jeu';
      this.avant = performance.now();
    }
  }

  bouger(dir) {
    if (this.mode !== 'jeu') return false;
    const e = this.e;
    e.col = Math.max(0, Math.min(2, e.col + dir));
    return true;
  }

  image(t) {
    const dt = Math.min(0.05, Math.max(0, (t - this.avant) / 1000));
    this.avant = t;
    if (this.mode === 'decor') this.e.t += dt;
    else if (this.mode !== 'pause') this.maj(dt);
    this.dessiner();
  }

  bulle(texte, ancre, duree) {
    const e = this.e;
    e.bulles = e.bulles.filter((b) => b.ancre !== ancre);
    e.bulles.push({ texte, ancre, vie: duree, max: duree });
  }

  maj(dt) {
    const e = this.e;
    const m = e.mur;
    const v = this.v;
    const hm = v.taille / v.ppm;
    const joue = this.mode === 'jeu';
    const y0 = e.y;
    e.t += dt;

    const d = e.col - e.x;
    const pas = dt / 0.16;
    e.x = Math.abs(d) <= pas ? e.col : e.x + Math.sign(d) * pas;
    const vise = Math.abs(d) > 0.02 ? Math.sign(d) : 0;
    e.penche += (vise - e.penche) * Math.min(1, dt * 14);
    if (e.invincible > 0) e.invincible -= dt;
    if (e.visageT > 0) {
      e.visageT -= dt;
      if (e.visageT <= 0) e.visage = 'content';
    }
    if (e.secousse > 0) e.secousse -= dt;

    if (joue) {
      if (e.t > e.depart) {
        e.y += m.vitesse * dt;
        e.phase += (dt * m.vitesse * Math.PI * 2) / 0.95;
      }
      if (e.t >= e.prochaine && e.y < m.hauteur - 6) {
        this.lacher();
        e.prochaine = e.t + entre(e.r, m.intervalle[0], m.intervalle[1]);
      }
      const fin = m.hauteur - 0.25;
      if (e.y >= fin) {
        e.y = fin;
        this.mode = 'sommet';
        e.issue = 'sommet';
        e.sommetT = 0;
        e.bulles = [];
        this.bulle('Ding !', 'cloche', 1.5);
        this.confettis();
      }
      const p = Math.min(1, e.y / fin);
      if (Math.abs(p - e.progres) > 0.003) {
        e.progres = p;
        this.rappels.progres(p);
      }
    } else if (e.issue === 'sommet') {
      e.sommetT += dt;
      if (this.mode === 'sommet' && e.sommetT > 2.1) {
        this.mode = 'fini';
        this.rappels.fin({ gagne: true, i: e.i, etoiles: e.etoiles });
      }
    } else if (e.issue === 'chute') {
      e.chuteT += dt;
      e.chuteV += 16 * dt;
      e.chuteY += e.chuteV * dt;
      if (this.mode === 'chute' && e.chuteT > 1.3) {
        this.mode = 'fini';
        this.rappels.fin({ gagne: false, i: e.i, etoiles: e.etoiles, progres: e.y / m.hauteur });
      }
    }

    const corpsY = e.y + 0.1 * hm;

    for (const o of e.objets) {
      if (o.etat === 'alerte') {
        o.reste -= dt;
        if (o.reste <= 0) {
          o.etat = 'tombe';
          o.Y = e.y + v.cy / v.ppm + 0.8;
        }
      } else if (o.etat === 'tombe') {
        o.Y -= m.chute * dt;
        o.rot += o.vrot * dt;
        if (joue && e.invincible <= 0 && Math.abs(o.col - e.x) < 0.42 && Math.abs(o.Y - corpsY) < 0.46 * hm) {
          this.aie(o.type);
          o.etat = 'rebond';
          o.vx = (o.col >= e.x ? 1 : -1) * 2.4;
          o.vy = 3.2;
          o.vie = 1.1;
          o.vrot = 12 * Math.sign(o.vx);
        } else if (o.Y < e.y - (v.H - v.cy) / v.ppm - 1.5) {
          o.fini = true;
        }
      } else {
        o.col += o.vx * dt;
        o.vy -= 14 * dt;
        o.Y += o.vy * dt;
        o.rot += o.vrot * dt;
        o.vie -= dt;
        if (o.vie <= 0) o.fini = true;
      }
    }
    e.objets = e.objets.filter((o) => !o.fini);

    for (const s of e.obstacles) {
      if (s.col2 != null) {
        const a = (e.t * Math.PI * 2) / s.periode + s.ph;
        s.x = s.col + (s.col2 - s.col) * (0.5 - 0.5 * Math.cos(a));
        s.sensVol = Math.sin(a) * (s.col2 - s.col) >= 0 ? 1 : -1;
      } else {
        s.x = s.col;
      }
      s.Yv = s.Y + (s.type === 'araignee' ? 0.4 * Math.sin(e.t * 2 + s.ph) : 0);
      if (s.touche) {
        s.fuite += dt;
        continue;
      }
      if (joue && s.type === 'chevre' && !s.bele && s.Y - e.y < 3.6) {
        s.bele = true;
        e.bulles.push({ texte: 'Bêêê !', ancre: { obstacle: s }, vie: 1.4, max: 1.4 });
      }
      if (joue && e.invincible <= 0 && Math.abs(s.x - e.x) < 0.42 && Math.abs(s.Yv - corpsY) < s.demi + 0.22 * hm) {
        s.touche = true;
        s.fuite = 0;
        this.aie(s.type);
      }
    }

    for (const b of e.bonus) {
      if (b.pris || !joue) continue;
      if (Math.abs(b.col - e.x) < 0.45 && Math.abs(b.Y - corpsY) < 0.5 * hm) {
        b.pris = true;
        if (b.type === 'etoile') {
          e.etoiles += 1;
          this.rappels.etoiles(e.etoiles);
          this.bulle(choisir(Math.random, BRAVO), 'grimpeur', 1);
          this.etincelles(D.ex(v, b.col), D.ey(v, b.Y), D.COULEURS.soleil);
        } else {
          if (e.coeurs < 3) {
            e.coeurs += 1;
            this.rappels.coeurs(e.coeurs, false);
          }
          this.bulle('+1 cœur', 'grimpeur', 1);
          this.etincelles(D.ex(v, b.col), D.ey(v, b.Y), D.COULEURS.corail);
        }
      }
    }

    const dCam = (e.y - y0) * v.ppm;
    for (const p of e.particules) {
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt + dCam;
      p.rot += p.vr * dt;
      p.vie -= dt;
    }
    e.particules = e.particules.filter((p) => p.vie > 0 && p.y < v.H + 40);

    for (const b of e.bulles) b.vie -= dt;
    e.bulles = e.bulles.filter((b) => b.vie > 0);
  }

  // Lâche un objet d'en haut, en laissant toujours au moins une voie libre.
  lacher() {
    const e = this.e;
    const m = e.mur;
    const actifs = e.objets.filter((o) => o.etat !== 'rebond').length;
    if (actifs >= m.max) return;
    const menaces = new Set();
    for (const o of e.objets) {
      if (o.etat === 'alerte' || (o.etat === 'tombe' && o.Y > e.y - 0.3)) menaces.add(o.col);
    }
    for (const s of e.obstacles) {
      if (!s.touche && s.Y > e.y - 0.5 && s.Y < e.y + 4.5) {
        menaces.add(s.col);
        if (s.col2 != null) menaces.add(s.col2);
      }
    }
    // Il doit rester une voie libre juste à côté du grimpeur (ou la sienne) :
    // sinon il faudrait traverser une voie où quelque chose tombe.
    const ici = e.col;
    const possibles = [0, 1, 2].filter((c) => {
      const s = new Set(menaces);
      s.add(c);
      return [0, 1, 2].some((k) => !s.has(k) && Math.abs(k - ici) <= 1);
    });
    if (!possibles.length) return;
    const col = possibles.includes(ici) && e.r() < 0.55 ? ici : choisir(e.r, possibles);
    e.objets.push({
      type: choisir(e.r, m.tombe), col, etat: 'alerte', reste: m.alerte,
      Y: 0, rot: e.r() * 6, vrot: (e.r() - 0.5) * 3, vx: 0, vy: 0, vie: 0,
    });
  }

  aie(type) {
    const e = this.e;
    e.coeurs -= 1;
    e.invincible = 1.6;
    e.visage = 'aie';
    e.visageT = 0.9;
    if (!mqCalme.matches) e.secousse = 0.28;
    this.rappels.coeurs(e.coeurs, true);
    if (e.coeurs <= 0) {
      this.mode = 'chute';
      e.issue = 'chute';
      e.chuteT = 0;
      e.chuteV = -2;
      e.chuteY = 0;
      e.bulles = [];
      this.bulle('Oups !', 'grimpeur', 1.2);
      return;
    }
    this.bulle(type === 'chevre' ? 'Bêêê !' : choisir(Math.random, AIE), 'grimpeur', 0.9);
  }

  confettis() {
    if (mqCalme.matches) return;
    const v = this.v;
    const e = this.e;
    const x = v.ox + v.G / 2;
    const y = D.ey(v, e.mur.hauteur + 0.5);
    const couleurs = Object.values(D.COULEURS);
    for (let i = 0; i < 48; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = 260 + Math.random() * 360;
      e.particules.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 720,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, vie: 1.8 + Math.random() * 0.8,
        couleur: couleurs[i % couleurs.length], taille: 4 + Math.random() * 3, forme: i % 5 === 0 ? 'etoile' : 'rect',
      });
    }
  }

  etincelles(x, y, couleur) {
    if (mqCalme.matches) return;
    const e = this.e;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const sp = 120 + Math.random() * 60;
      e.particules.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 120, rot: 0, vr: 3, vie: 0.6, couleur, taille: 5, forme: 'etoile' });
    }
  }

  dessiner() {
    const ctx = this.ctx;
    const v = this.v;
    const e = this.e;
    const th = mqSombre.matches ? D.THEMES.sombre : D.THEMES.clair;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    v.camY = e.y;
    v.dx = 0;
    v.dy = 0;
    if (e.secousse > 0) {
      const f = e.secousse / 0.28;
      v.dx = (Math.random() - 0.5) * 9 * f;
      v.dy = (Math.random() - 0.5) * 6 * f;
    }
    const plan = e.plan;
    const m = e.mur;
    const t = e.t;
    const coul = D.couleurPanneau(m, th);

    D.dessinerFond(ctx, v, plan, th);
    const yMin = v.camY - (v.H - v.cy) / v.ppm - 1;
    const yMax = v.camY + v.cy / v.ppm + 1.5;
    for (const vo of plan.volumes) {
      if (vo.Y > yMin - 1 && vo.Y < yMax + 1) D.dessinerVolume(ctx, D.ex(v, vo.X), D.ey(v, vo.Y), vo.l * v.colW, vo.h * v.ppm, vo.type, coul);
    }
    for (const p of plan.prises) {
      if (p.Y > yMin && p.Y < yMax) D.dessinerPrise(ctx, D.ex(v, p.X), D.ey(v, p.Y), p.r * v.colW, p.couleur, p.forme, p.rot);
    }
    if (yMin < 1) {
      for (let c = 0; c < 3; c++) D.dessinerEtiquette(ctx, D.ex(v, c) - v.colW * 0.3, D.ey(v, 0.02), v.colW * 0.2, D.COULEURS[m.voies[c]], c + 1);
    }
    if (yMax > m.hauteur) {
      const ang = e.issue === 'sommet' ? Math.sin(e.sommetT * 14) * 0.5 * Math.max(0, 1 - e.sommetT / 2.2) : 0;
      D.dessinerCloche(ctx, v, plan, mqCalme.matches ? 0 : ang);
    }
    D.dessinerTapis(ctx, v, th);

    const k = v.s * 0.8;
    for (const b of e.bonus) {
      if (b.pris || b.Y < yMin || b.Y > yMax) continue;
      D.dessinerBonus(ctx, b.type, D.ex(v, b.col), D.ey(v, b.Y), k * 1.15, t + b.Y);
    }
    for (const s of e.obstacles) {
      if (s.Yv < yMin - 2 || s.Yv > yMax + 2) continue;
      this.dessinerAccroche(s, k, t, th, coul);
    }

    this.dessinerPerso();

    for (const o of e.objets) {
      if (o.etat !== 'alerte') D.dessinerObjet(ctx, o.type, D.ex(v, o.col), D.ey(v, o.Y), k, o.rot);
    }
    for (const o of e.objets) {
      if (o.etat === 'alerte') D.dessinerAlerte(ctx, D.ex(v, o.col), v.hautHUD + v.taille * 0.34, o.type, t, v.taille * 0.3, th);
    }
    for (const p of e.particules) D.dessinerParticule(ctx, p);
    for (const b of e.bulles) this.dessinerBulle(b, th);
  }

  dessinerAccroche(s, k, t, th, coul) {
    const ctx = this.ctx;
    const v = this.v;
    let x = D.ex(v, s.x);
    let y = D.ey(v, s.Yv);
    const f = s.fuite;
    const bouge = s.col2 != null;
    const vole = (s.touche && (s.type === 'pigeon' || s.type === 'chauvesouris')) || bouge;
    if (s.touche) {
      if (f > 1.6) return;
      if (s.type === 'araignee') y -= f * v.ppm * 6;
      else if (s.type !== 'chevre') {
        x += f * v.colW * 2.5 * s.sens;
        y -= f * v.ppm * 3;
      }
    }
    const echelle = s.type === 'chevre' ? k * 1.35 : k * 1.15;
    if (s.type === 'pigeon' && !vole) D.dessinerPrise(ctx, x, y + 26 * echelle, 0.13 * v.colW, D.COULEURS.soleil, FORME_RONDE, 0);
    if (s.type === 'chauvesouris' && !vole) D.dessinerPrise(ctx, x, y - 32 * echelle, 0.12 * v.colW, D.COULEURS.menthe, FORME_RONDE, 0);
    if (s.type === 'araignee') {
      ctx.strokeStyle = th.sombre ? 'rgba(230, 228, 255, 0.7)' : 'rgba(43, 42, 90, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, Math.min(y, D.ey(v, s.Y + 2.4)));
      ctx.lineTo(x, y - 12 * echelle);
      ctx.stroke();
    }
    const sens = bouge ? s.sensVol : s.sens;
    D.dessinerAccroche(ctx, s.type, x, y, echelle, t + s.ph, { vole, sens, volume: D.melange(coul, '#000000', 0.18) });
    if (s.type === 'chauvesouris' && !vole) {
      const z = (t * 0.6 + s.ph) % 1;
      ctx.save();
      ctx.globalAlpha = 1 - z;
      ctx.fillStyle = th.sombre ? '#E6E4FF' : D.ENCRE;
      ctx.font = `700 ${Math.round(13 + z * 6)}px Poppins, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('z', x + 22 * echelle + z * 10, y - 6 * echelle - z * 26);
      ctx.restore();
    }
  }

  dessinerPerso() {
    const e = this.e;
    const v = this.v;
    let pose;
    if (this.mode === 'decor') pose = D.poseSuspendu(e.t);
    else if (e.issue === 'sommet') pose = D.poseSommet(e.sommetT);
    else if (e.issue === 'chute') pose = D.poseChute(e.chuteT);
    else {
      pose = D.poseGrimpe(e.phase, e.penche);
      pose.visage = e.visage;
    }
    const x = D.ex(v, e.x);
    const y = D.ey(v, e.y) + e.chuteY * v.ppm;
    if (y - v.taille > v.H) return;
    const alpha = e.invincible > 0 && e.issue !== 'chute' ? (Math.floor(e.invincible * 10) % 2 ? 0.4 : 1) : 1;
    D.dessinerGrimpeur(this.ctx, x, y, v.s, this.perso, pose, alpha);
  }

  dessinerBulle(b, th) {
    const v = this.v;
    const e = this.e;
    // (x, y) : où pointe la bulle ; decale : de combien la bulle se place à droite de ce point
    let x;
    let y;
    let decale = 0;
    if (b.ancre === 'coach') {
      x = v.L / 2;
      y = v.H * 0.84;
    } else if (b.ancre === 'cloche') {
      x = v.ox + v.G / 2;
      y = D.ey(v, e.mur.hauteur + 1.12);
    } else if (b.ancre && b.ancre.obstacle) {
      const s = b.ancre.obstacle;
      x = D.ex(v, s.x);
      y = D.ey(v, s.Yv) - v.taille * 0.38;
    } else {
      x = D.ex(v, e.x);
      y = D.ey(v, e.y) + e.chuteY * v.ppm - v.taille * 0.62;
    }
    const ctx = this.ctx;
    const taille = Math.max(15, Math.round(v.taille * 0.19));
    const w = D.largeurBulle(ctx, b.texte, taille);
    const marge = w / 2 + 8;
    const xc = Math.max(marge, Math.min(v.L - marge, x + decale));
    const age = b.max - b.vie;
    const pop = mqCalme.matches ? 1 : Math.min(1, age / 0.14);
    ctx.save();
    ctx.globalAlpha = Math.min(1, b.vie / 0.25);
    D.dessinerBulle(ctx, xc, y, b.texte, taille, th, 0.7 + 0.3 * pop, x - xc);
    ctx.restore();
  }
}
