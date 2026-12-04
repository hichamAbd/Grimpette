#!/usr/bin/env python3
"""Essai du jeu dans un navigateur sans écran, à la taille d'un téléphone.

Usage :  python3 tools/essai.py [dossier_des_captures]
Il faut Playwright pour Python et Google Chrome. Le script sert lui-même les fichiers du dépôt.
Il prend des captures de chaque écran en clair et en sombre, à 390 px et à 320 px de large,
joue un mur jusqu'en haut, perd un mur, teste la pause, puis le fonctionnement sans connexion.
Il vérifie qu'aucune erreur n'apparaît dans la console. Code de sortie 1 en cas de problème.
"""

import functools
import http.server
import json
import os
import sys
import threading

from playwright.sync_api import sync_playwright

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else "/tmp/essai-grimpette"
PORT = 8766
BASE = f"http://localhost:{PORT}/"
CHROME = "/usr/bin/google-chrome"

problemes = []


def servir():
    class Silencieux(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass

    handler = functools.partial(Silencieux, directory=RACINE)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def page_neuve(nav, largeur=390, hauteur=844, sombre=False, nom="", sw=False, stockage=None):
    ctx = nav.new_context(
        viewport={"width": largeur, "height": hauteur},
        device_scale_factor=2,
        color_scheme="dark" if sombre else "light",
        locale="fr-FR",
        timezone_id="Europe/Paris",
        service_workers="allow" if sw else "block",
        is_mobile=True,
        has_touch=True,
    )
    if stockage:
        ctx.add_init_script(
            "".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(json.dumps(v))});" for k, v in stockage.items())
        )
    page = ctx.new_page()

    def console(m):
        if m.type in ("error", "warning") and "Service Worker registration blocked" not in m.text:
            problemes.append(f"[{nom}] console {m.type}: {m.text}")

    page.on("console", console)
    page.on("pageerror", lambda e: problemes.append(f"[{nom}] erreur de page: {e}"))
    return ctx, page


def photo(page, nom, attente=350):
    page.wait_for_timeout(attente)
    page.screenshot(path=os.path.join(SORTIE, nom + ".png"))


def deborde(page, nom):
    trop = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    if trop > 1:
        problemes.append(f"[{nom}] la page dépasse en largeur de {trop}px")


def visible(page, sel):
    return page.locator(sel).is_visible()


def tour_des_ecrans(nav, largeur, hauteur, sombre):
    nom = f"{largeur}-{'sombre' if sombre else 'clair'}"
    ctx, page = page_neuve(nav, largeur, hauteur, sombre, nom)
    page.goto(BASE + "#essai")
    page.wait_for_selector("#titre:not([hidden])")
    photo(page, f"{nom}-1-titre", 600)
    deborde(page, nom)
    page.click("#b-jouer")
    page.wait_for_selector("#perso:not([hidden])")
    photo(page, f"{nom}-2-perso")
    page.click(".genre[data-genre=grimpeuse]")
    page.click(".casque[data-casque=menthe]")
    photo(page, f"{nom}-3-perso-choisi")
    page.click("#b-perso-ok")
    page.wait_for_selector("#murs:not([hidden])")
    photo(page, f"{nom}-4-murs")
    page.locator(".tag").nth(2).click(force=True)
    if not visible(page, "#murs"):
        problemes.append(f"[{nom}] un mur fermé a lancé la partie")
    page.locator(".tag").first.click()
    page.wait_for_selector("#hud:not([hidden])")
    photo(page, f"{nom}-5-depart", 900)
    page.wait_for_timeout(3200)
    photo(page, f"{nom}-6-en-jeu", 0)
    # changer de voie en touchant la gauche puis la droite de l'écran
    page.mouse.click(40, hauteur * 0.5)
    page.wait_for_timeout(250)
    col = page.evaluate("grimpetteEssai.jeu.e.col")
    if col != 0:
        problemes.append(f"[{nom}] toucher à gauche n'a pas déplacé le grimpeur (voie {col})")
    page.mouse.click(largeur - 40, hauteur * 0.5)
    page.mouse.click(largeur - 40, hauteur * 0.5)
    page.wait_for_timeout(250)
    col = page.evaluate("grimpetteEssai.jeu.e.col")
    if col != 2:
        problemes.append(f"[{nom}] toucher à droite n'a pas déplacé le grimpeur (voie {col})")
    page.click("#b-pause")
    page.wait_for_selector("#pause:not([hidden])")
    photo(page, f"{nom}-7-pause")
    y1 = page.evaluate("grimpetteEssai.jeu.e.y")
    page.wait_for_timeout(600)
    y2 = page.evaluate("grimpetteEssai.jeu.e.y")
    if abs(y2 - y1) > 0.001:
        problemes.append(f"[{nom}] le grimpeur monte pendant la pause")
    page.click("#b-continuer")
    # aller presque en haut et gagner
    page.evaluate("grimpetteEssai.jeu.e.invincible = 99; grimpetteEssai.jeu.e.y = grimpetteEssai.jeu.e.mur.hauteur - 4")
    for _ in range(150):
        if page.evaluate("grimpetteEssai.jeu.mode") == "sommet":
            break
        page.wait_for_timeout(100)
    photo(page, f"{nom}-8-sommet", 450)
    page.wait_for_selector("#fin:not([hidden])", timeout=15000)
    photo(page, f"{nom}-9-gagne", 900)
    titre = page.inner_text("#t-fin")
    if "haut" not in titre:
        problemes.append(f"[{nom}] titre de victoire inattendu : {titre}")
    ouverts = page.evaluate("JSON.parse(localStorage.getItem('grimpette.progres')).ouverts")
    if ouverts != 2:
        problemes.append(f"[{nom}] le mur 2 ne s'est pas ouvert ({ouverts})")
    page.click("#b-fin-1")
    page.wait_for_selector("#hud:not([hidden])")
    if page.evaluate("grimpetteEssai.jeu.e.i") != 1:
        problemes.append(f"[{nom}] « Mur suivant » n'a pas lancé le mur 2")
    # perdre : trois coups
    page.wait_for_timeout(1500)
    page.evaluate("for (let k = 0; k < 3; k++) { grimpetteEssai.jeu.e.invincible = 0; grimpetteEssai.jeu.aie('croissant'); }")
    page.wait_for_timeout(400)
    photo(page, f"{nom}-10-chute", 0)
    page.wait_for_selector("#fin:not([hidden])", timeout=5000)
    photo(page, f"{nom}-11-perdu", 600)
    if "cœurs" not in page.inner_text("#t-fin"):
        problemes.append(f"[{nom}] l'écran de défaite n'apparaît pas")
    page.click("#b-fin-2")
    page.wait_for_selector("#murs:not([hidden])")
    photo(page, f"{nom}-12-murs-apres", 500)
    ctx.close()


def murs_difficiles(nav, sombre):
    nom = f"murs-{'sombre' if sombre else 'clair'}"
    stockage = {
        "grimpette.progres": {"ouverts": 6, "etoiles": [3, 2, 1, 0, 0, 0]},
        "grimpette.perso": {"genre": "grimpeur", "casque": "ciel", "choisi": True},
    }
    ctx, page = page_neuve(nav, 390, 844, sombre, nom, stockage=stockage)
    page.goto(BASE + "#essai")
    page.wait_for_selector("#titre:not([hidden])")
    photo(page, f"{nom}-titre", 500)
    page.click("#b-jouer")
    page.wait_for_selector("#murs:not([hidden])")
    photo(page, f"{nom}-liste")
    for i in range(1, 6):
        page.evaluate(f"grimpetteEssai.lancer({i})")
        page.evaluate("grimpetteEssai.jeu.e.invincible = 999")
        page.wait_for_timeout(200)
        # avancer jusqu'à la première chose posée sur le mur, pour la voir
        page.evaluate(
            "(() => { const e = grimpetteEssai.jeu.e; const o = e.obstacles[1] || e.obstacles[0];"
            " e.y = o ? o.Y - 3 : 12; })()"
        )
        page.wait_for_timeout(2600)
        photo(page, f"{nom}-mur{i + 1}", 0)
    ctx.close()


def sans_connexion(nav):
    nom = "hors-ligne"
    ctx, page = page_neuve(nav, 390, 844, False, nom, sw=True)
    page.goto(BASE)
    page.wait_for_selector("#titre:not([hidden])")
    page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    page.wait_for_timeout(1200)
    ctx.set_offline(True)
    page.reload()
    page.wait_for_selector("#titre:not([hidden])", timeout=8000)
    photo(page, "hors-ligne", 600)
    police = page.evaluate("document.fonts.check('700 20px Poppins')")
    if not police:
        problemes.append("[hors-ligne] la police Poppins ne s'est pas chargée")
    ctx.close()


def main():
    os.makedirs(SORTIE, exist_ok=True)
    srv = servir()
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=CHROME, headless=True)
        for (l, h) in ((390, 844), (320, 568)):
            for sombre in (False, True):
                tour_des_ecrans(nav, l, h, sombre)
        murs_difficiles(nav, False)
        murs_difficiles(nav, True)
        sans_connexion(nav)
        nav.close()
    srv.shutdown()
    if problemes:
        print("PROBLÈMES :")
        for pb in problemes:
            print(" -", pb)
        sys.exit(1)
    print("Tout va bien. Captures dans", SORTIE)


if __name__ == "__main__":
    main()
