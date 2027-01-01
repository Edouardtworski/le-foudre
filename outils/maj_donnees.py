#!/usr/bin/env python3
"""Recopie les relevés de prix (données) vers page/, après contrôle. Ne touche jamais au code du site.

Usage : python3 outils/maj_donnees.py <dossier contenant les fichiers lus dans la page Claude « Le Foudre »>

Les fichiers sont reconnus à leur contenu, peu importe leur nom :
  « var DATA= » -> data.js, « var P= » -> catalogue.js, « var ADJ= » -> adj.js,
  « var WK= » -> whisky.js, « var WKH= » -> whisky-hist.js.
Contrôles, pour chaque fichier : c'est une simple donnée (JSON strict, donc aucun code), aucun texte n'y cache
de balise ni d'adresse piégée, et il n'a pas fondu par rapport à la version en place.
Si un seul contrôle échoue, RIEN n'est écrit (code de sortie 2). Code 0 : fait, ou rien à changer.
"""
import datetime
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = ROOT + "/page"
NOMS = {"DATA": "data.js", "P": "catalogue.js", "ADJ": "adj.js", "WK": "whisky.js", "WKH": "whisky-hist.js"}
BALISE = re.compile(r"<\s*[A-Za-z/!?]")
ADRESSE = re.compile(r"^\s*(javascript|data|vbscript|file|blob)\s*:", re.I)


def lire(chemin):
    """(variable, objet, octets) si le fichier est une donnée connue ; None sinon ; ValueError s'il est mal formé"""
    try:
        brut = open(chemin, "rb").read()
        s = brut.decode("utf-8")
    except (OSError, UnicodeDecodeError):
        return None
    t = re.sub(r"^\ufeff?\s*(/\*.*?\*/\s*)*", "", s, flags=re.S)
    m = re.match(r"var\s+([A-Za-z_]\w*)\s*=\s*", t)
    if not m or m.group(1) not in NOMS:
        return None
    corps = t[m.end():].rstrip()
    if corps.endswith(";"):
        corps = corps[:-1]
    try:
        obj = json.loads(corps)
    except ValueError as e:
        raise ValueError("%s : ce n'est pas une simple donnée (%s)" % (NOMS[m.group(1)], str(e)[:80]))
    return m.group(1), obj, brut


def textes(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for k, v in o.items():
            yield k
            yield from textes(v)
    elif isinstance(o, list):
        for v in o:
            yield from textes(v)


def compte(var, o):
    """quelques grandeurs par fichier, pour repérer un fichier qui a fondu"""
    if var == "P":
        return {"etiquettes": len(o), "variantes": sum(len(p[7]) for p in o)}
    if var == "ADJ":
        return {"ventes": len(o)}
    if var == "WK":
        return {"whiskies": len(o["p"])}
    if var == "WKH":
        return {"historiques": len(o)}
    offres = o.get("offers", [])
    n = sum(len(x[1]) for x in offres) if isinstance(offres, list) else sum(len(v) for v in offres.values())
    return {"offres": n, "sources": len(o.get("sites", {}))}


SEUIL = {"etiquettes": 0.95, "variantes": 0.95, "ventes": 0.95, "whiskies": 0.9, "historiques": 0.9, "offres": 0.5, "sources": 0.8}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    trouves, code_vu, refus = {}, {}, []
    for racine, _, fichiers in os.walk(sys.argv[1]):
        for f in sorted(fichiers):
            chemin = os.path.join(racine, f)
            if os.path.getsize(chemin) > 40_000_000:
                continue
            try:
                r = lire(chemin)
            except ValueError as e:
                refus.append(str(e))
                continue
            if r:
                if r[0] in trouves and trouves[r[0]][1] != r[2]:
                    refus.append("%s : deux versions différentes dans le dossier" % NOMS[r[0]])
                trouves[r[0]] = (r[1], r[2])
                continue
            try:
                brut = open(chemin, "rb").read()
            except OSError:
                continue
            if b"function startSync(" in brut:
                code_vu["app.js"] = hashlib.sha256(brut).hexdigest()
            elif b"<title>Le Foudre</title>" in brut:
                code_vu["index.html"] = hashlib.sha256(brut).hexdigest()
    if not trouves and not refus:
        print("REFUS : aucun fichier de données reconnu dans", sys.argv[1])
        sys.exit(2)

    bilan, a_ecrire = {}, {}
    demain = (datetime.date.today() + datetime.timedelta(days=2)).isoformat()
    for var, (obj, brut) in sorted(trouves.items()):
        nom = NOMS[var]
        try:
            c = compte(var, obj)
        except Exception as e:                                     # forme inattendue
            refus.append("%s : forme inattendue (%s)" % (nom, str(e)[:60]))
            continue
        for t in textes(obj):
            if BALISE.search(t) or ADRESSE.match(t):
                refus.append("%s : texte suspect « %s »" % (nom, t[:60]))
                break
        ancien = None
        if os.path.exists(PAGE + "/" + nom):
            try:
                ancien = lire(PAGE + "/" + nom)
            except ValueError:
                ancien = None
        if ancien:
            ca = compte(var, ancien[1])
            for k, v in c.items():
                if v < SEUIL[k] * ca[k]:
                    refus.append("%s : %s a fondu (%d au lieu de %d)" % (nom, k, v, ca[k]))
            if len(brut) < 0.5 * len(ancien[2]):
                refus.append("%s : fichier deux fois plus petit qu'avant" % nom)
            if var in ("DATA", "WK"):
                d0, d1 = str(ancien[1].get("date", "")), str(obj.get("date", ""))
                if d1 < d0:
                    refus.append("%s : date du relevé plus ancienne (%s au lieu de %s)" % (nom, d1, d0))
        if var in ("DATA", "WK"):
            d1 = str(obj.get("date", ""))
            if not re.match(r"^\d{4}-\d\d-\d\d$", d1) or d1 > demain:
                refus.append("%s : date du relevé invalide (%s)" % (nom, d1))
            c["date"] = d1
        bilan[nom] = c
        if not ancien or ancien[2] != brut:
            a_ecrire[nom] = brut

    if refus:
        print("REFUS, rien n'est écrit :")
        for r in refus:
            print(" -", r)
        sys.exit(2)

    for nom, brut in a_ecrire.items():
        open(PAGE + "/" + nom, "wb").write(brut)
    manquants = [n for n in NOMS.values() if n not in bilan]
    for var, nom in NOMS.items():                                  # fichiers non fournis : on décrit la version en place
        if nom in manquants and os.path.exists(PAGE + "/" + nom):
            try:
                r = lire(PAGE + "/" + nom)
                bilan[nom] = compte(var, r[1])
                if var in ("DATA", "WK"):
                    bilan[nom]["date"] = str(r[1].get("date", ""))
            except Exception:
                pass
    etat = {"releve": bilan.get("data.js", {}).get("date"), "whisky": bilan.get("whisky.js", {}).get("date"),
            "compte": {k: v for c in bilan.values() for k, v in c.items() if k != "date"},
            "sha256": {n: hashlib.sha256(open(PAGE + "/" + n, "rb").read()).hexdigest() for n in sorted(NOMS.values()) if os.path.exists(PAGE + "/" + n)}}
    chemin_etat = PAGE + "/maj.json"
    avant = None
    if os.path.exists(chemin_etat):
        try:
            avant = json.load(open(chemin_etat))
        except ValueError:
            avant = None
    if a_ecrire or not avant or {k: avant.get(k) for k in etat} != etat:
        etat["fait_le"] = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
        json.dump(etat, open(chemin_etat, "w"), indent=1, ensure_ascii=False)

    print("CHANGÉ :" if a_ecrire else "RIEN À CHANGER.", ", ".join(sorted(a_ecrire)))
    print("relevé du", etat["releve"], "| whiskies du", etat["whisky"], "|", ", ".join("%s %s" % (v, k) for k, v in etat["compte"].items()))
    if manquants:
        print("fichiers absents du dossier (version en place gardée) :", ", ".join(manquants))
    try:
        ref = json.load(open(ROOT + "/outils/code.json"))
    except (OSError, ValueError):
        ref = {}
    for f, h in sorted(code_vu.items()):
        if ref.get(f) and ref[f] != h:
            print("ATTENTION : le code de l'appli (%s) a changé dans la page Claude. Le site garde son code actuel ; à reprendre à la main." % f)


if __name__ == "__main__":
    main()
