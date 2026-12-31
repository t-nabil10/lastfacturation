# FacturationPro V2 — Phase 2 (31/12/2026)

## Installation
npm ci && npm run dev (ou npm run build). Variables : voir .env.example ; .env.local est rempli.

## Supabase
1. SQL Editor : exécuter les deux fichiers de supabase/migrations dans l'ordre.
2. Authentication : créer l'utilisateur administrateur, puis désactiver les inscriptions publiques.

## Fait
Mode Démo et CRUD Clients/Articles ; connexion Supabase (email + mot de passe) ; Clients/Articles en base en mode réel.

## Tests exécutés
Compilation OK. Navigateur (Démo) : ajout, rafraîchissement, modification, recherche, suppression pour Clients et Articles : OK.
Non testés : connexion Supabase, migrations, RLS, filtres, tri, affichage mobile.

## Limites
Phase 3 et PDF non commencés. Pas de fiche client détaillée ni de pagination. Tableau de bord non relié à Supabase.
Le dossier _ancien_build est l'ancienne version compilée : ne pas la publier.
