# Foudre & Flacons (site public)

Le juste prix des spiritueux : prix relevés chaque jour (Chartreuse, whisky), alertes et cave personnelle avec compte.

- `page/` : le site, publié tel quel sur GitHub Pages par `.github/workflows/pages.yml` à chaque changement.
  - `index.html`, `app.js` : le code de l'appli, adapté au site par `outils/construire.py`.
  - `data.js`, `catalogue.js`, `adj.js`, `whisky.js`, `whisky-hist.js` : relevés de prix et catalogues, remplacés chaque jour.
  - `maj.json` : date et contenu de la dernière mise à jour des données.
  - `config.js` : adresse du projet Supabase et clé publique (faite pour être dans la page, elle n'est pas secrète).
- `src/` : ce qui est propre au site (comptes, styles, mentions légales, logo, icônes). Recopié dans `page/` par `outils/construire.py`.
- `outils/construire.py` : fabrique `page/` à partir du code de l'appli. Lancé à la main, après relecture du code.
- `outils/maj_donnees.py` : recopie les relevés du jour dans `page/` après contrôle (simples données, rien de suspect, rien qui a fondu). C'est la seule chose que fait la mise à jour quotidienne.
- `outils/pages.js` : fabrique à chaque publication une page par bouteille et par famille (non gardées dans le dépôt). `outils/reglages.json` : adresse du site, et `indexable` à passer à `true` le jour de l'ouverture à Google.
- `outils/logo/faire_logo.py` : redessine le logo en tracés (polices libres Montserrat et Libre Baskerville).
- `supabase/schema.sql` : la table des caves et ses règles (chacun ne voit et ne change que ses propres lignes).

Site en test : non référencé (balise `noindex`) tant que la page légale n'est pas validée.
