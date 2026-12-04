// Hasard « reproductible » : une même graine donne toujours la même suite de nombres.
// Sert à dessiner chaque mur pareil à chaque partie (on peut apprendre « sa » voie),
// alors que les objets qui tombent, eux, changent à chaque fois.

export function hasard(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (r, a, b) => a + r() * (b - a);
export const choisir = (r, liste) => liste[Math.floor(r() * liste.length)];
