// Tout ce qui se dessine sur le mur, en formes simples (aucune image à télécharger).
// Unités : les personnages et objets sont dessinés dans une boîte d'environ 100 unités,
// puis mis à l'échelle de l'écran.

export const ENCRE = '#2B2A5A';

export const COULEURS = {
  corail: '#FF6B5B',
  soleil: '#FFC23A',
  menthe: '#2EC79A',
  ciel: '#3EA6FF',
  lilas: '#A585FF',
  rose: '#FF7DBE',
};

export const THEMES = {
  clair: {
    sombre: false,
    plafond: '#E7E8F2', poutre: '#CDD0E2', abatJour: '#8E91B0', lampe: '#FFF4CF', halo: null,
    sol: '#B9BCD0', tapis: '#3E5BD8', tapisHaut: '#6481F4', tapisBord: '#2C44A8',
    bulle: '#FFFFFF', bulleTexte: ENCRE, bulleBord: ENCRE,
  },
  sombre: {
    sombre: true,
    plafond: '#13122B', poutre: '#24234A', abatJour: '#3B3A66', lampe: '#FFE59A', halo: 'rgba(255, 229, 154, 0.09)',
    sol: '#0F0E24', tapis: '#2D45AE', tapisHaut: '#4A66DE', tapisBord: '#1F3388',
    bulle: '#2B2A5A', bulleTexte: '#FFFFFF', bulleBord: '#8F8DD6',
  },
};

const PEAU = '#EDB68D';
const TSHIRT = '#3E5BD8';
const PANTALON = '#5A55A0';
const CHAUSSON = '#FFC23A';
const CHEVEUX = '#5B3A2B';
const TOUR = Math.PI * 2;

// ——— petits outils ———

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function melange(a, b, t) {
  const A = rgb(a), B = rgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export function arrondi(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function rond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TOUR);
}

function ovale(ctx, x, y, rx, ry, a = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, a, 0, TOUR);
}

// Position à l'écran d'un point du mur (X en « voies » : 0, 1, 2 ; Y en mètres).
export const ex = (v, X) => v.ox + v.colW * (X + 0.5) + v.dx;
export const ey = (v, Y) => v.cy - (Y - v.camY) * v.ppm + v.dy;

// ——— le mur ———

const panneaux = new Map();

function panneau(couleur, w, h, dpr, sombre) {
  const cle = `${couleur}|${w}|${h}|${dpr}`;
  if (panneaux.has(cle)) return panneaux.get(cle);
  if (panneaux.size > 24) panneaux.clear();
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = couleur;
  g.fillRect(0, 0, w, h);
  // fil du contreplaqué, très discret
  g.strokeStyle = melange(couleur, sombre ? '#FFFFFF' : '#000000', 0.045);
  g.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    const x = (w * i) / 4;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + w * 0.06, h * 0.3, x - w * 0.06, h * 0.6, x + w * 0.03, h);
    g.stroke();
  }
  // trous des inserts (là où l'on visse les prises), une grille comme dans une vraie salle
  g.fillStyle = melange(couleur, '#000000', sombre ? 0.35 : 0.2);
  const pas = w / 5;
  const r = Math.max(1.1, w * 0.01);
  for (let x = pas / 2; x < w; x += pas) {
    for (let y = pas / 2; y < h; y += pas) {
      rond(g, x, y, r);
      g.fill();
    }
  }
  // joints entre les panneaux
  g.strokeStyle = melange(couleur, '#000000', sombre ? 0.45 : 0.16);
  g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
  panneaux.set(cle, c);
  return c;
}

export function couleurPanneau(mur, th) {
  return th.sombre ? mur.panneau.sombre : mur.panneau.clair;
}

export function dessinerFond(ctx, v, plan, th) {
  const m = plan.mur;
  const coul = couleurPanneau(m, th);
  const yHaut = ey(v, m.hauteur + 1.05);
  const yBas = ey(v, -0.6);

  ctx.fillStyle = th.plafond;
  ctx.fillRect(0, 0, v.L, v.H);
  if (yHaut > -v.ppm * 3) plafond(ctx, v, yHaut, th);

  const haut = Math.max(0, yHaut);
  const bas = Math.min(v.H, yBas);
  if (bas > haut) {
    const pw = v.colW;
    const ph = v.colW * 2;
    const img = panneau(coul, pw, ph, v.dpr, th.sombre);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, haut, v.L, bas - haut);
    ctx.clip();
    const phM = ph / v.ppm;
    const yMin = v.camY - (v.H - v.cy) / v.ppm - phM;
    const yMax = v.camY + v.cy / v.ppm + phM;
    const k0 = Math.floor((yMin + 0.6) / phM);
    const k1 = Math.ceil((yMax + 0.6) / phM);
    const x0 = v.ox - Math.ceil(v.ox / pw) * pw + v.dx;
    for (let k = k0; k <= k1; k++) {
      const yb = Math.round(ey(v, k * phM - 0.6));
      for (let x = x0; x < v.L; x += pw) ctx.drawImage(img, Math.floor(x), yb - Math.round(ph), Math.ceil(pw) + 1, Math.round(ph) + 1);
    }
    ctx.restore();
  }

  // le bord en haut du mur
  const yL = ey(v, m.hauteur + 1.05);
  const hL = v.ppm * 0.2;
  if (yL + hL > 0 && yL < v.H) {
    ctx.fillStyle = melange(coul, '#000000', th.sombre ? 0.35 : 0.28);
    ctx.fillRect(0, yL, v.L, hL);
    ctx.fillStyle = melange(coul, '#FFFFFF', 0.3);
    ctx.fillRect(0, yL, v.L, 2);
  }

  if (yBas < v.H) {
    ctx.fillStyle = th.sol;
    ctx.fillRect(0, yBas, v.L, v.H - yBas);
  }
}

function plafond(ctx, v, yHaut, th) {
  const p = v.ppm;
  const yp = yHaut - p * 1.5;
  ctx.strokeStyle = th.poutre;
  ctx.lineWidth = Math.max(2, p * 0.05);
  ctx.beginPath();
  for (let x = -p; x < v.L + p; x += p * 0.8) {
    ctx.moveTo(x, yp);
    ctx.lineTo(x + p * 0.4, yp - p * 0.7);
    ctx.lineTo(x + p * 0.8, yp);
  }
  ctx.stroke();
  ctx.fillStyle = th.poutre;
  ctx.fillRect(0, yp - p * 0.8, v.L, p * 0.14);
  ctx.fillRect(0, yp - p * 0.07, v.L, p * 0.14);
  for (let i = 0; i < 3; i++) {
    const x = v.ox + (v.G * (i + 0.5)) / 3 + v.dx;
    const lw = v.colW * 0.3;
    const yl = yp + p * 0.45;
    ctx.strokeStyle = th.poutre;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, yp);
    ctx.lineTo(x, yl);
    ctx.stroke();
    if (th.halo) {
      ctx.fillStyle = th.halo;
      ctx.beginPath();
      ctx.moveTo(x - lw * 0.4, yl + lw * 0.3);
      ctx.lineTo(x + lw * 0.4, yl + lw * 0.3);
      ctx.lineTo(x + lw * 1.9, yHaut);
      ctx.lineTo(x - lw * 1.9, yHaut);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = th.abatJour;
    ctx.beginPath();
    ctx.arc(x, yl + lw * 0.3, lw * 0.5, Math.PI, TOUR);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = th.lampe;
    ovale(ctx, x, yl + lw * 0.3, lw * 0.34, lw * 0.12);
    ctx.fill();
  }
}

export function dessinerTapis(ctx, v, th) {
  const yt = ey(v, -0.48);
  const yb = ey(v, -1.7);
  if (yt > v.H) return;
  const ep = v.ppm * 0.14;
  const r = v.ppm * 0.22;
  ctx.fillStyle = th.tapisBord;
  arrondi(ctx, -r, yt + ep, v.L + 2 * r, yb - yt, r);
  ctx.fill();
  ctx.fillStyle = th.tapis;
  arrondi(ctx, -r, yt, v.L + 2 * r, yb - yt - ep, r);
  ctx.fill();
  ctx.fillStyle = th.tapisHaut;
  ctx.fillRect(0, yt + r * 0.35, v.L, Math.max(2, v.ppm * 0.07));
  ctx.strokeStyle = th.tapisBord;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  const pas = v.colW * 1.5;
  for (let x = v.ox - Math.ceil(v.ox / pas) * pas + v.colW * 0.75 + v.dx; x < v.L; x += pas) {
    ctx.beginPath();
    ctx.moveTo(x, yt + r);
    ctx.lineTo(x, yb - ep * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

// Une prise : une forme ronde un peu bosselée, avec sa vis au milieu.
function cheminPrise(ctx, forme, r) {
  const n = forme.length;
  const pts = forme.map((f, i) => {
    const a = (i / n) * TOUR;
    return [Math.cos(a) * r * f, Math.sin(a) * r * f * 0.84];
  });
  const mil = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const d = mil(pts[n - 1], pts[0]);
  ctx.beginPath();
  ctx.moveTo(d[0], d[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mil(p, pts[(i + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

export function dessinerPrise(ctx, x, y, r, couleur, forme, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.rotate(rot);
  ctx.translate(0, r * 0.14);
  ctx.fillStyle = 'rgba(30, 28, 70, 0.2)';
  cheminPrise(ctx, forme, r);
  ctx.fill();
  ctx.translate(0, -r * 0.14);
  ctx.fillStyle = couleur;
  cheminPrise(ctx, forme, r);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ovale(ctx, -r * 0.3, -r * 0.3, r * 0.3, r * 0.15, -0.5);
  ctx.fill();
  ctx.fillStyle = melange(couleur, '#000000', 0.45);
  rond(ctx, 0, 0, Math.max(1.5, r * 0.17));
  ctx.fill();
  ctx.restore();
}

export function dessinerVolume(ctx, x, y, w, h, type, coul) {
  const clair = melange(coul, '#FFFFFF', 0.22);
  const fonce = melange(coul, '#000000', 0.14);
  const bord = melange(coul, '#000000', 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = bord;
  if (type === 'tri') {
    ctx.fillStyle = clair;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(-w / 2, h / 2);
    ctx.lineTo(0, h * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fonce;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(0, h * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = clair;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fonce;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Étiquette de voie scotchée au pied de chaque voie, comme en salle.
export function dessinerEtiquette(ctx, x, y, w, couleur, numero) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06);
  ctx.fillStyle = couleur;
  ctx.fillRect(-w / 2, -w * 0.22, w, w * 0.44);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(-w * 0.28, -w * 0.15, w * 0.56, w * 0.3);
  ctx.fillStyle = ENCRE;
  ctx.font = `700 ${Math.round(w * 0.26)}px Poppins, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(numero), 0, w * 0.02);
  ctx.restore();
}

export function dessinerCloche(ctx, v, plan, angle) {
  const x = v.ox + v.G / 2 + v.dx;
  const y0 = ey(v, plan.mur.hauteur + 0.86);
  const k = (v.ppm * 0.42) / 42;
  ctx.save();
  ctx.translate(x, y0);
  ctx.scale(k, k);
  ctx.fillStyle = ENCRE;
  ctx.fillRect(-3, -2, 6, 10);
  ctx.translate(0, 8);
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = ENCRE;
  rond(ctx, angle * 14, 31, 4.5);
  ctx.fill();
  ctx.fillStyle = COULEURS.soleil;
  ctx.beginPath();
  ctx.moveTo(-15, 24);
  ctx.quadraticCurveTo(-17, 2, -8, -1);
  ctx.quadraticCurveTo(0, -5, 8, -1);
  ctx.quadraticCurveTo(17, 2, 15, 24);
  ctx.lineTo(20, 29);
  ctx.lineTo(-20, 29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.quadraticCurveTo(-11, 12, -10, 20);
  ctx.stroke();
  ctx.restore();
}

// ——— le grimpeur ———

export function poseGrimpe(phase, penche) {
  const a = 0.5 + 0.5 * Math.sin(phase);
  const b = 0.5 + 0.5 * Math.sin(phase + Math.PI);
  return {
    mg: [-21 + penche * 9, -40 - 16 * a],
    md: [21 + penche * 9, -40 - 16 * b],
    pg: [-13 + penche * 5, 42 - 12 * b],
    pd: [13 + penche * 5, 42 - 12 * a],
    corps: -2 * Math.sin(phase * 2),
    incl: penche * 0.13,
    visage: 'content',
    queue: Math.sin(phase) * 0.35 - penche * 0.4,
  };
}

export function poseSuspendu(t) {
  const s = Math.sin(t * 1.6);
  return { mg: [-19, -55], md: [19, -55], pg: [-10 + s * 3, 44], pd: [10 + s * 3, 45], corps: 0, incl: s * 0.05, visage: 'content', queue: s * 0.4 };
}

export function poseSommet(t) {
  const w = Math.sin(t * 11);
  return { mg: [-20, -50], md: [28 + w * 6, -66 - Math.abs(w) * 3], pg: [-12, 40], pd: [12, 34], corps: -2, incl: 0.04, visage: 'joie', queue: w * 0.3 };
}

export function poseChute(t) {
  return { mg: [-30, -48], md: [30, -48], pg: [-20, 38], pd: [20, 38], corps: 0, incl: t * 3.5, visage: 'aie', queue: 0.9 };
}

function membre(ctx, a, b, cote, largeur, couleur, plie = 6) {
  const genou = [(a[0] + b[0]) / 2 + cote * plie, (a[1] + b[1]) / 2 + 2];
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(genou[0], genou[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = largeur + 5;
  ctx.stroke();
  ctx.strokeStyle = couleur;
  ctx.lineWidth = largeur;
  ctx.stroke();
  return genou;
}

function bras(ctx, epaule, main, cote) {
  const coude = membre(ctx, epaule, main, cote, 8, PEAU, 7);
  const t = 0.5;
  ctx.beginPath();
  ctx.moveTo(epaule[0], epaule[1]);
  ctx.lineTo(epaule[0] + (coude[0] - epaule[0]) * t, epaule[1] + (coude[1] - epaule[1]) * t);
  ctx.strokeStyle = TSHIRT;
  ctx.lineWidth = 11;
  ctx.stroke();
}

function visage(ctx, type) {
  ctx.fillStyle = 'rgba(255, 107, 91, 0.35)';
  ovale(ctx, -11, -21, 3.6, 2.2);
  ctx.fill();
  ovale(ctx, 11, -21, 3.6, 2.2);
  ctx.fill();
  ctx.strokeStyle = ENCRE;
  ctx.fillStyle = ENCRE;
  ctx.lineWidth = 2.2;
  if (type === 'aie') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -30);
      ctx.lineTo(s * 4.5, -27.5);
      ctx.lineTo(s * 9, -25);
      ctx.stroke();
    }
    ovale(ctx, 0, -20, 2.8, 3.4);
    ctx.fill();
  } else if (type === 'joie') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 6.5, -26, 3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, -23, 5.5, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COULEURS.corail;
    ovale(ctx, 0, -19.6, 2.6, 1.5);
    ctx.fill();
  } else {
    for (const s of [-1, 1]) {
      ovale(ctx, s * 6.5, -27, 2.4, 2.9);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    rond(ctx, -5.8, -28, 0.9);
    ctx.fill();
    rond(ctx, 7.2, -28, 0.9);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -23, 4.6, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }
}

export function dessinerGrimpeur(ctx, x, y, s, perso, p, alpha = 1) {
  const casque = COULEURS[perso.casque] || COULEURS.corail;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(p.incl);
  ctx.translate(0, p.corps);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (perso.genre === 'grimpeuse') {
    ctx.save();
    ctx.translate(13, -40);
    ctx.rotate(0.55 + p.queue);
    ctx.fillStyle = CHEVEUX;
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 2.6;
    ovale(ctx, 8, 9, 7, 13, -0.35);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = casque;
    rond(ctx, 1.5, 0.5, 3.6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  membre(ctx, [-7, 15], p.pg, -1, 11, PANTALON);
  membre(ctx, [7, 15], p.pd, 1, 11, PANTALON);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = ENCRE;
  for (const [fx, fy] of [p.pg, p.pd]) {
    ctx.fillStyle = CHAUSSON;
    ovale(ctx, fx, fy + 2, 7.5, 5);
    ctx.fill();
    ctx.stroke();
  }

  bras(ctx, [-11, -6], p.mg, -1);
  bras(ctx, [11, -6], p.md, 1);

  ctx.fillStyle = TSHIRT;
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 2.6;
  arrondi(ctx, -14, -14, 28, 32, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ENCRE;
  ctx.fillRect(-14, 10.5, 28, 5.5);
  ctx.fillStyle = COULEURS.soleil;
  ctx.fillRect(-3, 10.5, 6, 5.5);
  ctx.fillStyle = '#FFFFFF';
  arrondi(ctx, 9, 13, 9, 10, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = casque;
  ctx.fillRect(9.6, 13.6, 7.8, 3);

  ctx.fillStyle = PEAU;
  for (const [hx, hy] of [p.mg, p.md]) {
    rond(ctx, hx, hy, 5.2);
    ctx.fill();
    ctx.stroke();
  }

  rond(ctx, 0, -31, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = CHEVEUX;
  ctx.beginPath();
  ctx.moveTo(-16.5, -35);
  ctx.quadraticCurveTo(-9, -28, -2, -34);
  ctx.quadraticCurveTo(6, -27.5, 16.5, -35);
  ctx.lineTo(17, -40);
  ctx.lineTo(-17, -40);
  ctx.closePath();
  ctx.fill();
  if (perso.genre === 'grimpeuse') {
    ovale(ctx, -16.5, -27, 3.6, 8, 0.15);
    ctx.fill();
    ovale(ctx, 16.5, -27, 3.6, 8, -0.15);
    ctx.fill();
  }

  visage(ctx, p.visage);

  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = casque;
  ctx.beginPath();
  ctx.arc(0, -36, 20, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = melange(casque, '#000000', 0.16);
  arrondi(ctx, -22, -38.5, 44, 5.5, 2.7);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -36, 14.5, Math.PI * 1.22, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = ENCRE;
  arrondi(ctx, 2.5, -52, 6, 3, 1.5);
  ctx.fill();
  arrondi(ctx, 9.5, -48.5, 5, 3, 1.5);
  ctx.fill();
  ctx.restore();
}

// ——— les objets qui tombent ———

function croissant(ctx) {
  const tailles = [8, 12, 15.5, 12, 8];
  ctx.translate(0, -10);
  for (const i of [0, 4, 1, 3, 2]) {
    const a = ((-150 + i * 30) * Math.PI) / 180;
    const x = Math.cos(a) * 25;
    const y = 30 + Math.sin(a) * 25;
    ctx.fillStyle = i === 2 ? '#F0B256' : '#E39A3E';
    ovale(ctx, x, y, tailles[i] * 0.85, tailles[i], a + Math.PI / 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
  ovale(ctx, -3, 2, 5, 2.4, -0.2);
  ctx.fill();
}

function baguette(ctx) {
  ctx.fillStyle = '#D8923D';
  arrondi(ctx, -44, -10, 88, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#F7D58F';
  ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 15 - 5, -5);
    ctx.lineTo(i * 15 + 5, 4);
    ctx.stroke();
  }
}

function fromage(ctx) {
  ctx.fillStyle = '#FFD15C';
  ctx.beginPath();
  ctx.moveTo(-36, 16);
  ctx.lineTo(34, 16);
  ctx.lineTo(34, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E3A631';
  for (const [x, y, r] of [[16, 6, 5], [26, -7, 3.6], [4, 11, 3]]) {
    rond(ctx, x, y, r);
    ctx.fill();
  }
}

function sac(ctx) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [x, y, r] of [[-9, -32, 6], [3, -38, 8], [14, -30, 5]]) {
    rond(ctx, x, y, r);
    ctx.fill();
  }
  ctx.fillStyle = COULEURS.lilas;
  arrondi(ctx, -18, -14, 36, 34, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F5F3FF';
  arrondi(ctx, -20, -22, 40, 12, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -20);
  ctx.quadraticCurveTo(20, -24, 22, -30);
  ctx.stroke();
  ctx.fillStyle = COULEURS.soleil;
  rond(ctx, 22, -31, 3.5);
  ctx.fill();
  ctx.stroke();
}

function chausson(ctx) {
  ctx.fillStyle = COULEURS.rose;
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.quadraticCurveTo(-36, -20, -12, -20);
  ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(34, -8, 38, 8);
  ctx.quadraticCurveTo(10, 16, -30, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-30, 14);
  ctx.quadraticCurveTo(10, 18, 38, 8);
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#FFFFFF';
  arrondi(ctx, -9, -19, 10, 24, 3);
  ctx.fill();
  ctx.stroke();
}

function casqueObjet(ctx) {
  ctx.fillStyle = COULEURS.menthe;
  ctx.beginPath();
  ctx.arc(0, 10, 30, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = melange(COULEURS.menthe, '#000000', 0.16);
  arrondi(ctx, -33, 7, 66, 7, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ENCRE;
  arrondi(ctx, -10, -12, 8, 4, 2);
  ctx.fill();
  arrondi(ctx, 3, -12, 8, 4, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, 14);
  ctx.quadraticCurveTo(0, 34, 24, 14);
  ctx.stroke();
}

export function etoile(ctx, R = 20) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? R * 0.48 : R;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function coeur(ctx, s = 1) {
  ctx.beginPath();
  ctx.moveTo(0, 16 * s);
  ctx.bezierCurveTo(-22 * s, 2 * s, -18 * s, -18 * s, 0, -8 * s);
  ctx.bezierCurveTo(18 * s, -18 * s, 22 * s, 2 * s, 0, 16 * s);
  ctx.closePath();
}

const OBJETS = { croissant, baguette, fromage, sac, chausson, casque: casqueObjet };

export function dessinerObjet(ctx, type, x, y, k, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.rotate(rot);
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  (OBJETS[type] || croissant)(ctx);
  ctx.restore();
}

export function dessinerBonus(ctx, type, x, y, k, t) {
  ctx.save();
  ctx.translate(x, y);
  const p = 1 + 0.07 * Math.sin(t * 5);
  ctx.scale(k * p, k * p);
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  if (type === 'etoile') {
    ctx.rotate(Math.sin(t * 2) * 0.15);
    ctx.fillStyle = COULEURS.soleil;
    etoile(ctx, 21);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ovale(ctx, -5, -6, 4, 2.4, -0.6);
    ctx.fill();
  } else {
    ctx.fillStyle = COULEURS.corail;
    coeur(ctx, 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ovale(ctx, -8, -6, 4, 2.4, -0.6);
    ctx.fill();
  }
  ctx.restore();
}

// ——— ce qui est posé sur le mur ———

function pigeon(ctx, t, vole) {
  ctx.fillStyle = '#7D869C';
  ctx.beginPath();
  ctx.moveTo(-20, 2);
  ctx.lineTo(-38, 10);
  ctx.lineTo(-35, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (vole) {
    const b = Math.sin(t * 22) * 0.9;
    ctx.fillStyle = '#8A93A9';
    ctx.save();
    ctx.rotate(-0.6 + b);
    ovale(ctx, -6, -20, 9, 20);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#A3ABBF';
  ovale(ctx, 0, 0, 24, 17);
  ctx.fill();
  ctx.stroke();
  if (!vole) {
    ctx.fillStyle = '#8A93A9';
    ovale(ctx, -5, -1, 15, 10, -0.15);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(-2, 0);
    ctx.moveTo(-11, 4);
    ctx.lineTo(-1, 5);
    ctx.stroke();
  }
  ctx.fillStyle = '#5FB89B';
  ovale(ctx, 14, -9, 8, 7);
  ctx.fill();
  const hb = vole ? 0 : Math.sin(t * 6) * 2.5;
  ctx.fillStyle = '#A3ABBF';
  rond(ctx, 20 + hb, -18, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  rond(ctx, 23 + hb, -20, 3.4);
  ctx.fill();
  ctx.fillStyle = ENCRE;
  rond(ctx, 24 + hb, -20, 1.7);
  ctx.fill();
  ctx.fillStyle = '#3A3850';
  ctx.beginPath();
  ctx.moveTo(29 + hb, -19);
  ctx.lineTo(36 + hb, -16);
  ctx.lineTo(29 + hb, -14);
  ctx.closePath();
  ctx.fill();
  if (!vole) {
    ctx.strokeStyle = '#FF8A4C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, 16);
    ctx.lineTo(-6, 23);
    ctx.moveTo(6, 16);
    ctx.lineTo(7, 23);
    ctx.stroke();
  }
}

function chauveSouris(ctx, t, vole) {
  const corps = '#5D4C8C';
  const tete = '#6E5CA0';
  if (vole) {
    const b = Math.sin(t * 18);
    ctx.fillStyle = corps;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(s * 16, -14 - b * 10);
      ctx.lineTo(s * 36, -8 - b * 16);
      ctx.quadraticCurveTo(s * 30, 0, s * 26, 6 + b * 4);
      ctx.quadraticCurveTo(s * 20, 2, s * 14, 8);
      ctx.quadraticCurveTo(s * 8, 4, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = tete;
    rond(ctx, 0, 0, 12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, -6);
    ctx.lineTo(-8, -17);
    ctx.lineTo(-2, -10);
    ctx.moveTo(9, -6);
    ctx.lineTo(8, -17);
    ctx.lineTo(2, -10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    rond(ctx, -4.5, -1, 3.4);
    ctx.fill();
    rond(ctx, 4.5, -1, 3.4);
    ctx.fill();
    ctx.fillStyle = ENCRE;
    rond(ctx, -4, 0, 1.7);
    ctx.fill();
    rond(ctx, 5, 0, 1.7);
    ctx.fill();
    return;
  }
  // endormie, la tête en bas, suspendue à une prise
  ctx.strokeStyle = ENCRE;
  ctx.beginPath();
  ctx.moveTo(-4, -30);
  ctx.lineTo(-4, -22);
  ctx.moveTo(4, -30);
  ctx.lineTo(4, -22);
  ctx.stroke();
  ctx.fillStyle = corps;
  ovale(ctx, 0, -6, 16, 19);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, -20);
  ctx.quadraticCurveTo(-11, -6, -6, 8);
  ctx.moveTo(7, -20);
  ctx.quadraticCurveTo(11, -6, 6, 8);
  ctx.stroke();
  ctx.fillStyle = tete;
  ctx.beginPath();
  ctx.moveTo(-9, 18);
  ctx.lineTo(-11, 30);
  ctx.lineTo(-3, 22);
  ctx.moveTo(9, 18);
  ctx.lineTo(11, 30);
  ctx.lineTo(3, 22);
  ctx.fill();
  ctx.stroke();
  rond(ctx, 0, 14, 11);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 4.5, 13, 2.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 107, 91, 0.4)';
  ovale(ctx, -7, 10, 2.5, 1.6);
  ctx.fill();
  ovale(ctx, 7, 10, 2.5, 1.6);
  ctx.fill();
}

function araignee(ctx, t) {
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 3.2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const w = Math.sin(t * 7 + i * 1.3) * 3;
      ctx.beginPath();
      ctx.moveTo(s * 9, -6 + i * 4);
      ctx.lineTo(s * 23, -16 + i * 8 + w);
      ctx.lineTo(s * 30, -4 + i * 9 + w);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#433D6E';
  rond(ctx, 0, 0, 15);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  rond(ctx, -5.5, -2, 5.2);
  ctx.fill();
  rond(ctx, 5.5, -2, 5.2);
  ctx.fill();
  ctx.fillStyle = ENCRE;
  rond(ctx, -5, 0, 2.5);
  ctx.fill();
  rond(ctx, 6, 0, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 5, 3.5, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

function chevre(ctx, t, volume) {
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = ENCRE;
  ctx.fillStyle = volume;
  ctx.beginPath();
  ctx.moveTo(-40, 30);
  ctx.lineTo(40, 30);
  ctx.lineTo(28, 12);
  ctx.lineTo(-28, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 4.5;
  for (const x of [-16, -8, 8, 16]) {
    ctx.beginPath();
    ctx.moveTo(x, -2);
    ctx.lineTo(x + (x < 0 ? -1 : 1), 11);
    ctx.stroke();
  }
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#F7F5EF';
  ctx.beginPath();
  ctx.moveTo(-24, -14);
  ctx.lineTo(-29, -21);
  ctx.lineTo(-22, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ovale(ctx, 0, -8, 25, 13);
  ctx.fill();
  ctx.stroke();
  const hb = Math.sin(t * 3) * 1.5;
  ctx.save();
  ctx.translate(20, -22 + hb);
  ctx.strokeStyle = '#9A8F7E';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-2, -8);
  ctx.quadraticCurveTo(-8, -20, -16, -16);
  ctx.moveTo(3, -8);
  ctx.quadraticCurveTo(0, -20, -8, -20);
  ctx.stroke();
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#E9E5DA';
  ovale(ctx, -9, -3, 7, 3.5, 0.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F7F5EF';
  ovale(ctx, 4, 0, 10, 9, 0.35);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E6E2D6';
  ctx.beginPath();
  ctx.moveTo(7, 8);
  ctx.lineTo(10, 17);
  ctx.lineTo(3, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  rond(ctx, 5, -2, 3.6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ENCRE;
  ctx.fillRect(3, -2.8, 4.4, 1.7);
  rond(ctx, 12.5, 3, 1.3);
  ctx.fill();
  ctx.restore();
}

export function dessinerAccroche(ctx, type, x, y, k, t, options = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  if (options.sens < 0) ctx.scale(-1, 1);
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (type === 'pigeon') pigeon(ctx, t, options.vole);
  else if (type === 'chauvesouris') chauveSouris(ctx, t, options.vole);
  else if (type === 'araignee') araignee(ctx, t);
  else if (type === 'chevre') chevre(ctx, t, options.volume || '#9AA0B5');
  ctx.restore();
}

// ——— bulles et alertes ———

export function dessinerAlerte(ctx, x, y, type, t, R, th) {
  const p = 1 + 0.08 * Math.sin(t * 12);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(p, p);
  ctx.lineJoin = 'round';
  ctx.fillStyle = th.bulle;
  ctx.strokeStyle = COULEURS.corail;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, R, Math.PI * 0.62, Math.PI * 2.38);
  ctx.lineTo(0, R * 1.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  dessinerObjet(ctx, type, 0, 0, (R * 0.62) / 40, 0);
  const b = R * 0.38;
  ctx.fillStyle = COULEURS.corail;
  rond(ctx, R * 0.78, -R * 0.78, b);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(b * 1.5)}px Poppins, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', R * 0.78, -R * 0.74);
  ctx.restore();
}

// Bulle de bande dessinée : (cx, y) = centre bas de la bulle, la pointe descend vers (cx + pointe, y).
export function largeurBulle(ctx, texte, taille) {
  ctx.font = `700 ${taille}px Poppins, system-ui, sans-serif`;
  return ctx.measureText(texte).width + taille * 1.2;
}

export function dessinerBulle(ctx, cx, y, texte, taille, th, echelle = 1, pointe = 0) {
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(echelle, echelle);
  const w = largeurBulle(ctx, texte, taille);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const h = taille * 1.85;
  const yb = -taille * 0.45;
  const x0 = -w / 2, y0 = yb - h, r = h / 2;
  const lim = w / 2 - r - taille * 0.3;
  const p = pointe / echelle;
  const base = Math.max(-lim, Math.min(lim, p));
  ctx.fillStyle = th.bulle;
  ctx.strokeStyle = th.bulleBord;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 + r, y0);
  ctx.lineTo(x0 + w - r, y0);
  ctx.arc(x0 + w - r, y0 + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(base + taille * 0.3, yb);
  ctx.lineTo(p, 0);
  ctx.lineTo(base - taille * 0.3, yb);
  ctx.lineTo(x0 + r, yb);
  ctx.arc(x0 + r, y0 + r, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = th.bulleTexte;
  ctx.fillText(texte, 0, y0 + h / 2 + 1);
  ctx.restore();
}

export function dessinerParticule(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, p.vie / 0.4));
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.fillStyle = p.couleur;
  if (p.forme === 'etoile') {
    etoile(ctx, p.taille);
    ctx.fill();
  } else if (p.forme === 'rond') {
    rond(ctx, 0, 0, p.taille);
    ctx.fill();
  } else {
    ctx.fillRect(-p.taille, -p.taille * 0.5, p.taille * 2, p.taille);
  }
  ctx.restore();
}
