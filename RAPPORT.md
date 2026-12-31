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

## ICE + Phase 4 (partielle)
Migration 202612310004 à exécuter après les précédentes.
Testés : ICE (formulaires Clients et Dépenses, 7 cas), Dépenses (ajout, totaux, rafraîchissement, suppression, CSV), migrations SQL sur PostgreSQL embarqué (ICE clients et documents).
Non testés : ICE société, Supabase réel, RLS, mobile.
Restant : trésorerie, suivi clients, fournisseurs, statistiques, rapports PDF/XLSX, rappels, pièces jointes, catégories et taux gérés en table, pagination.

## Fournisseurs et Trésorerie
Migration 202612310005. Testés (Démo) : ajout fournisseur, ICE, historique, soldes, dépense reprise automatiquement, transfert neutre ; migration sur PostgreSQL embarqué.
Limites : Espèces = Caisse, autres modes = Banque ; dépense payée datée à la date de dépense.
Restant : suivi clients, statistiques, rapports, rappels.

## Créances et Statistiques
Testés (Démo) : solde avec paiement et avoir, synthèse, filtre Mois précédent, export CSV.
Restant : rapports PDF et XLSX, rappels, pièces jointes, pagination.

## Finition Phase 4
Migration 202612310006. Testés (Démo) : export Excel et PDF, rappels, pièce jointe.
Restant : recherche/pagination des listes de documents, catégories de dépenses et taux en table. Supabase réel, RLS et mobile non testés.

## Gestion des vendeurs
1. Exécuter la migration 0007, puis : insert into public.app_admin(user_id) select id from auth.users where email = 'VOTRE_EMAIL';
2. Déployer : supabase functions deploy seller-admin
3. Désactiver les inscriptions publiques.
Testés (PostgreSQL embarqué) : 15 cas RLS. Non testés : fonction seller-admin, connexion vendeur réelle.
Restant : voir la réponse de livraison.
