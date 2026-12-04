// Fabrique les icônes de Grimpette à partir d'un dessin SVG.
// À lancer avec : NODE_PATH=$(npm root -g) node tools/icones.cjs
// (demande le module « sharp », présent sur la machine de construction, pas dans le jeu).
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ENCRE = '#2B2A5A';
const BOIS = '#F0CE98';
const TROU = '#C9A574';
const PEAU = '#EDB68D';

function prise(cx, cy, r, couleur, n = 7, seed = 1) {
  let s = seed;
  const alea = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = 0.82 + alea() * 0.26;
    pts.push([cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f * 0.86]);
  }
  const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const d0 = m(pts[n - 1], pts[0]);
  let d = `M${d0[0].toFixed(1)} ${d0[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = m(p, pts[(i + 1) % n]);
    d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  }
  return `<path d="${d} Z" fill="${couleur}"/>
  <ellipse cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" rx="${r * 0.3}" ry="${r * 0.15}" fill="#fff" opacity=".4" transform="rotate(-28 ${cx - r * 0.3} ${cy - r * 0.3})"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.17}" fill="${ENCRE}" opacity=".55"/>`;
}

function grimpeur() {
  return `
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="M196 360 L150 250 L138 168" fill="none" stroke="${ENCRE}" stroke-width="50"/>
    <path d="M316 360 L364 250 L374 160" fill="none" stroke="${ENCRE}" stroke-width="50"/>
    <path d="M196 360 L150 250 L138 168" fill="none" stroke="${PEAU}" stroke-width="36"/>
    <path d="M316 360 L364 250 L374 160" fill="none" stroke="${PEAU}" stroke-width="36"/>
    <rect x="150" y="380" width="212" height="190" rx="64" fill="#3E5BD8" stroke="${ENCRE}" stroke-width="12"/>
    <circle cx="138" cy="166" r="30" fill="${PEAU}" stroke="${ENCRE}" stroke-width="12"/>
    <circle cx="374" cy="158" r="30" fill="${PEAU}" stroke="${ENCRE}" stroke-width="12"/>
    <circle cx="256" cy="318" r="98" fill="${PEAU}" stroke="${ENCRE}" stroke-width="12"/>
    <path d="M166 296 Q206 336 248 300 Q290 334 346 296 L348 268 L164 268 Z" fill="#5B3A2B"/>
    <ellipse cx="200" cy="352" rx="17" ry="10" fill="#FF6B5B" opacity=".4"/>
    <ellipse cx="312" cy="352" rx="17" ry="10" fill="#FF6B5B" opacity=".4"/>
    <ellipse cx="222" cy="330" rx="12" ry="15" fill="${ENCRE}"/>
    <ellipse cx="290" cy="330" rx="12" ry="15" fill="${ENCRE}"/>
    <circle cx="226" cy="324" r="4.5" fill="#fff"/>
    <circle cx="294" cy="324" r="4.5" fill="#fff"/>
    <path d="M232 362 Q256 386 280 362" fill="none" stroke="${ENCRE}" stroke-width="11"/>
    <path d="M146 290 A110 110 0 0 1 366 290 Z" fill="#3EA6FF" stroke="${ENCRE}" stroke-width="12"/>
    <rect x="136" y="280" width="240" height="28" rx="14" fill="#2F86D6" stroke="${ENCRE}" stroke-width="12"/>
    <path d="M190 232 A78 78 0 0 1 236 198" fill="none" stroke="#fff" stroke-width="14" opacity=".65"/>
  </g>`;
}

function dessin({ marge = 1 } = {}) {
  const trous = [];
  for (let x = 25.6; x < 512; x += 51.2) for (let y = 25.6; y < 512; y += 51.2) trous.push(`<circle cx="${x}" cy="${y}" r="4.5" fill="${TROU}"/>`);
  const t = (1 - marge) * 256;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="${BOIS}"/>
  ${trous.join('')}
  <path d="M170.7 0V512M341.3 0V512" stroke="#D9B47C" stroke-width="4"/>
  <g transform="translate(${t} ${t}) scale(${marge})">
  ${prise(128, 150, 60, '#FF6B5B', 7, 3)}
  ${prise(386, 140, 54, '#2EC79A', 7, 11)}
  ${prise(430, 430, 40, '#FFC23A', 7, 5)}
  ${prise(70, 440, 34, '#A585FF', 7, 8)}
  ${grimpeur()}
  </g>
</svg>
`;
}

const racine = path.join(__dirname, '..');
const dir = path.join(racine, 'icons');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'favicon.svg'), dessin());

(async () => {
  const normal = Buffer.from(dessin());
  const plein = Buffer.from(dessin({ marge: 0.78 }));
  await sharp(normal).resize(512, 512).png({ compressionLevel: 9 }).toFile(path.join(dir, 'icon-512.png'));
  await sharp(normal).resize(192, 192).png({ compressionLevel: 9 }).toFile(path.join(dir, 'icon-192.png'));
  await sharp(normal).resize(180, 180).png({ compressionLevel: 9 }).toFile(path.join(dir, 'apple-touch-icon.png'));
  await sharp(plein).resize(512, 512).png({ compressionLevel: 9 }).toFile(path.join(dir, 'icon-maskable-512.png'));
  console.log('icônes écrites dans', dir);
})();
