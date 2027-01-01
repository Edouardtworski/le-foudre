# Le Foudre (site public)

Suivi de prix de spiritueux (Chartreuse, whisky) et cave personnelle avec compte.

- `page/` : le site, publié tel quel sur GitHub Pages par `.github/workflows/pages.yml` à chaque changement.
  - `index.html`, `app.js` : l'appli.
  - `site.js`, `site.css` : comptes, cave par utilisateur, question des 18 ans, pied de page.
  - `config.js` : adresse du projet Supabase et clé publique (faite pour être dans la page, elle n'est pas secrète).
  - `data.js`, `catalogue.js`, `adj.js`, `whisky.js`, `whisky-hist.js` : relevés de prix et catalogues, remplacés à chaque relevé.
  - `legal.html` : mentions légales, confidentialité, conditions d'utilisation.
- `supabase/schema.sql` : la table des caves et ses règles (chacun ne voit et ne change que ses propres lignes).

Site en test : non référencé (balise `noindex`) tant que la page légale n'est pas validée.
