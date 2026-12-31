# Rapport – corrections Phase 2 (mode démo)
## Cause
index.html chargeait un ancien build (assets/) + phase2-demo.js : le code de src/ n'était jamais exécuté.
## Corrigé
- index.html charge src/main.tsx ; anciens fichiers déplacés dans _ancien_build/.
- Tri (récents / nom) ; champs Pays et Identifiant fiscal ajoutés.
## Tests exécutés
- npm run build : OK
- Navigateur (mode démo), Clients et Articles : ajout + rafraîchissement, modification, recherche, suppression : OK
- Non testés : filtres, mobile, Supabase, RLS.
## Restant / limites
- Phase 2 : connexion Supabase (Auth, CRUD, RLS non vérifiée), séparation réel/démo, fiche détail, pagination.
- Phase 3 : non commencée (factures, devis, BL, avoirs, numérotation, PDF).
## Installation
npm ci && npm run dev   (production : npm run build → dist/)
Supabase : voir supabase/README.md et .env.example.
