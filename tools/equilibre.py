#!/usr/bin/env python3
"""Vérifie la difficulté des murs avec un « joueur robot » qui réagit plus ou moins vite.

Usage :  python3 tools/equilibre.py
Le robot voit les bulles « ! » avec un temps de réaction donné (0,8 s ≈ un petit enfant,
0,5 s ≈ un grand enfant, 0,3 s ≈ un adulte attentif) et choisit la voie la moins dangereuse.
Pour chaque mur, il affiche le nombre de murs réussis et les cœurs perdus en moyenne.
"""

import functools
import http.server
import os
import threading

from playwright.sync_api import sync_playwright

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8767

ROBOT = """
({ i, reaction, essais }) => {
  const J = grimpetteEssai.jeu;
  const res = [];
  for (let n = 0; n < essais; n++) {
    grimpetteEssai.lancer(i);
    const e = J.e, m = e.mur;
    let t = 0, prochaine = 0, perdus = 0;
    const dt = 1 / 60;
    while (J.mode === 'jeu' && t < 300) {
      if (t >= prochaine) {
        prochaine = t + 0.12;
        const danger = [0, 0, 0];
        for (const o of e.objets) {
          if (o.etat === 'alerte' && m.alerte - o.reste >= reaction) danger[o.col] += 2;
          else if (o.etat === 'tombe' && o.Y > e.y - 0.5) danger[o.col] += 2;
        }
        for (const s of e.obstacles) {
          if (s.touche) continue;
          const d = s.Yv - e.y;
          if (d > -0.9 && d < 2.4) {
            danger[Math.round(s.x)] += 3;
            if (s.col2 != null) { danger[s.col] += 1; danger[s.col2] += 1; }
          }
        }
        for (const b of e.bonus) if (!b.pris && b.Y - e.y > 0 && b.Y - e.y < 3) danger[b.col] -= 0.5;
        const ici = e.col;
        let cible = ici;
        for (const c of [ici, ici - 1, ici + 1, ici - 2, ici + 2]) {
          if (c < 0 || c > 2) continue;
          if (danger[c] < danger[cible] - 0.01) cible = c;
        }
        if (cible !== ici) J.bouger(Math.sign(cible - ici));
      }
      const avant = e.coeurs;
      J.maj(dt);
      if (e.coeurs < avant) perdus += avant - e.coeurs;
      t += dt;
    }
    res.push({ gagne: e.issue === 'sommet', perdus, etoiles: e.etoiles, duree: Math.round(t) });
  }
  return res;
}
"""


def main():
    class Silencieux(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Silencieux, directory=RACINE))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
        page = nav.new_page(viewport={"width": 390, "height": 844})
        page.goto(f"http://localhost:{PORT}/#essai")
        page.wait_for_selector("#titre:not([hidden])")
        print("mur  réaction  réussis  cœurs perdus (moy.)  étoiles (moy.)  durée")
        for i in range(6):
            for reaction in (0.8, 0.5, 0.3):
                r = page.evaluate(ROBOT, {"i": i, "reaction": reaction, "essais": 12})
                gagnes = sum(1 for x in r if x["gagne"])
                perdus = sum(x["perdus"] for x in r) / len(r)
                etoiles = sum(x["etoiles"] for x in r) / len(r)
                duree = max(x["duree"] for x in r)
                print(f" {i + 1}     {reaction:.1f} s    {gagnes:2d}/12        {perdus:.1f}                {etoiles:.1f}          {duree} s")
        nav.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
