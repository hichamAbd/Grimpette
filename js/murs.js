// Les six murs de la salle, du plus facile au plus dur.
// Le mur 1 doit rester facile pour un enfant de 4 ans ; le mur 6 doit faire transpirer un enfant de 10 ans.
//
// hauteur     : longueur du mur, en mètres de jeu
// vitesse     : vitesse de montée du grimpeur (m/s) — environ 45 s par mur
// chute       : vitesse des objets qui tombent (m/s)
// alerte      : secondes pendant lesquelles la bulle « ! » prévient avant que l'objet tombe
// intervalle  : temps (s) entre deux objets qui tombent, au hasard entre ces deux valeurs
// max         : nombre d'objets qui tombent en même temps, au plus
// tombe       : ce qui tombe d'en haut
// accroche    : ce qui est posé sur le mur (le grimpeur arrive dessus en montant)
// ecart       : distance (m) entre deux choses posées sur le mur
// bouge       : parmi les choses posées, celles qui vont et viennent entre deux voies
// coeurs      : hauteurs (fraction du mur) où un cœur à attraper attend
// voies       : couleurs des prises des trois voies (gauche, milieu, droite)
// panneau     : couleur des panneaux du mur, de jour et de nuit (mode sombre)

export const MURS = [
  {
    nom: 'Le petit mur',
    sous: 'Attention aux croissants !',
    hauteur: 34, vitesse: 0.85, chute: 2.6, alerte: 1.7, intervalle: [2.6, 3.8], max: 1,
    tombe: ['croissant'],
    accroche: [], ecart: [0, 0], bouge: [],
    coeurs: [],
    voies: ['corail', 'ciel', 'menthe'],
    panneau: { clair: '#F0CE98', sombre: '#4A3B2B' },
  },
  {
    nom: 'La boulangerie',
    sous: 'Ça sent le pain chaud…',
    hauteur: 40, vitesse: 0.95, chute: 3.0, alerte: 1.5, intervalle: [2.1, 3.2], max: 2,
    tombe: ['croissant', 'baguette', 'fromage'],
    accroche: [], ecart: [0, 0], bouge: [],
    coeurs: [],
    voies: ['corail', 'lilas', 'soleil'],
    panneau: { clair: '#BEE5D2', sombre: '#22413B' },
  },
  {
    nom: 'Le pigeonnier',
    sous: 'Les pigeons font la sieste',
    hauteur: 46, vitesse: 1.05, chute: 3.3, alerte: 1.35, intervalle: [1.9, 2.9], max: 2,
    tombe: ['croissant', 'baguette'],
    accroche: ['pigeon'], ecart: [5, 7.5], bouge: [],
    coeurs: [0.5],
    voies: ['soleil', 'menthe', 'corail'],
    panneau: { clair: '#D8CCF4', sombre: '#312B54' },
  },
  {
    nom: 'Le grenier',
    sous: 'Chut, les chauves-souris dorment',
    hauteur: 52, vitesse: 1.12, chute: 3.7, alerte: 1.2, intervalle: [1.7, 2.6], max: 2,
    tombe: ['croissant', 'fromage', 'baguette'],
    accroche: ['chauvesouris', 'araignee', 'pigeon'], ecart: [4.5, 6.5], bouge: [],
    coeurs: [0.5],
    voies: ['rose', 'soleil', 'ciel'],
    panneau: { clair: '#BFD9F2', sombre: '#1F3852' },
  },
  {
    nom: 'Le vestiaire',
    sous: 'Qui a perdu ses chaussons ?',
    hauteur: 58, vitesse: 1.22, chute: 4.2, alerte: 1.05, intervalle: [1.45, 2.3], max: 2,
    tombe: ['sac', 'chausson', 'casque', 'baguette'],
    accroche: ['araignee', 'pigeon', 'chauvesouris'], ecart: [4, 6], bouge: ['pigeon'],
    coeurs: [0.45],
    voies: ['ciel', 'menthe', 'lilas'],
    panneau: { clair: '#F5C8B2', sombre: '#4A322C' },
  },
  {
    nom: 'Le grand mur',
    sous: 'Même la chèvre est là !',
    hauteur: 68, vitesse: 1.38, chute: 4.8, alerte: 0.9, intervalle: [1.2, 2.0], max: 3,
    tombe: ['croissant', 'baguette', 'fromage', 'sac', 'chausson', 'casque'],
    accroche: ['chevre', 'pigeon', 'chauvesouris', 'araignee'], ecart: [3.6, 5.4], bouge: ['pigeon', 'chauvesouris'],
    coeurs: [0.4, 0.72],
    voies: ['corail', 'soleil', 'ciel'],
    panneau: { clair: '#C8CDDA', sombre: '#272B3A' },
  },
];

// Demi-hauteur (en mètres) de ce qui est posé sur le mur, pour savoir si le grimpeur le touche.
export const DEMI = { pigeon: 0.4, chauvesouris: 0.44, araignee: 0.38, chevre: 0.66 };
