#!/usr/bin/env python3
"""Fabrique page/ : le code de l'appli (index.html, app.js) adapté au site, plus les fichiers de src/.

Usage : python3 outils/construire.py <dossier contenant index.html et app.js de l'appli>

Le code de l'appli vient de la page Claude « Le Foudre ». Il n'est repris ici qu'à la main, après relecture :
la mise à jour quotidienne (outils/maj_donnees.py) ne touche qu'aux données, jamais au code.
Si le dossier contient aussi les données, elles sont recopiées par le même contrôle que la mise à jour quotidienne.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE, SRC = ROOT + "/page", ROOT + "/src"
NOM = "Foudre &amp; Flacons"


def rep(s, a, b):
    assert s.count(a) == 1, ("attendu une fois dans le code de l'appli : " + a[:70], s.count(a))
    return s.replace(a, b)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    app = sys.argv[1].rstrip("/")
    os.makedirs(PAGE, exist_ok=True)
    code = {}

    # 1. index.html : titre, description, icônes, feuille de style et scripts du site
    raw = open(app + "/index.html", "rb").read()
    code["index.html"] = sha(raw)
    h = raw.decode("utf-8")
    a, b = h.find('<meta name="claude:search"'), 0
    if a >= 0:                                   # ligne réservée à la page Claude
        b = h.index(">", a) + 1
        h = h[:a] + h[b:].lstrip("\n")
    h = rep(h, "<title>Le Foudre</title>",
            "<title>Foudre &amp; Flacons · Le juste prix des spiritueux</title>\n"
            '<meta name="description" content="Foudre &amp; Flacons relève chaque jour les prix des Chartreuses et des whiskies '
            'dans les boutiques en ligne, les annonces et les enchères, et garde votre cave.">\n'
            '<meta name="robots" content="noindex">\n'
            '<meta name="theme-color" content="#EEF1EA">\n'
            '<link rel="icon" href="marque.svg" type="image/svg+xml">\n'
            '<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">\n'
            '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
            '<link rel="manifest" href="manifest.webmanifest">')
    h = rep(h, "</head>", '<link rel="stylesheet" href="site.css">\n</head>')
    h = rep(h, '<script src="app.js"></script>',
            '<script src="app.js"></script>\n'
            '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>\n'
            '<script src="config.js"></script>\n<script src="site.js"></script>')
    open(PAGE + "/index.html", "w", encoding="utf-8").write(h)

    # 2. app.js : le nom du site à la place de celui de l'appli (trois endroits, vérifiés un par un)
    raw = open(app + "/app.js", "rb").read()
    code["app.js"] = sha(raw)
    j = raw.decode("utf-8")
    j = rep(j, '<div class="brand" aria-label="Le Foudre"><span class="bw">Le Foudre</span>',
            '<div class="brand" aria-label="%s"><span class="bw">%s</span>' % (NOM, NOM))
    j = rep(j, 'name = "cave-le-foudre-" + today() + ".csv";', 'name = "cave-foudre-et-flacons-" + today() + ".csv";')
    j = rep(j, 'say("Export indisponible ici : ouvrez Le Foudre dans Claude sur ordinateur.");',
            'say("Export indisponible sur cet appareil.");')
    open(PAGE + "/app.js", "w", encoding="utf-8").write(j)

    # 3. fichiers du site (comptes, styles, pages, logo, icônes) ; config.js n'est jamais écrasé
    for f in sorted(os.listdir(SRC)):
        shutil.copyfile(SRC + "/" + f, PAGE + "/" + f)
    if not os.path.exists(PAGE + "/config.js"):
        open(PAGE + "/config.js", "w", encoding="utf-8").write(
            "// Adresse du projet Supabase et sa clé publique (faite pour être dans la page, elle n'est pas secrète).\n"
            'window.FOUDRE_CONFIG = {\n  url: "",\n  cle: ""\n};\n')
    open(PAGE + "/.nojekyll", "w").write("")
    json.dump(code, open(ROOT + "/outils/code.json", "w"), indent=1)
    print("code du site construit depuis", app)

    # 4. données, si elles sont là
    r = subprocess.run([sys.executable, ROOT + "/outils/maj_donnees.py", app])
    sys.exit(r.returncode)


if __name__ == "__main__":
    main()
