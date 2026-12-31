# FacturationPro V2 — Phase 2 (Clients & Articles)

Application PWA de gestion commerciale personnelle, en français (Maroc), avec devise DH.

## État de cette livraison

- Interface Phase 1 conservée.
- Module **Clients** : ajout, modification, suppression, recherche, filtre particulier/entreprise et coordonnées fiscales marocaines.
- Module **Articles** : ajout, modification, suppression, recherche, filtre produit/service, référence, unité, prix d'achat, prix de vente HT, TVA configurable et statut actif.
- Validation des champs obligatoires, contrôle des doublons ICE/référence, confirmations de suppression et notifications.
- Les données CRUD sont sauvegardées localement dans le navigateur pour que le mode démonstration soit utilisable immédiatement.
- Migration SQL Supabase fournie dans `supabase/migrations/` avec profils, tables métier, index et politiques RLS par utilisateur.

**Important :** le CRUD livré est actuellement en mode local/démonstration. La synchronisation Supabase et l'authentification réelle ne sont pas encore actives : elles nécessitent le Project URL et la clé publique de votre propre projet, puis l'intégration de l'authentification. Aucun identifiant Supabase n'a été inventé ou intégré au ZIP.

## Installation

Prérequis : Node.js 20+ et npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Le mode démonstration fonctionne sans variables Supabase.

## Vérification et production

```bash
npm run lint
npm run build
npm run preview
```

## Préparer Supabase

Consultez [`supabase/README.md`](supabase/README.md), puis exécutez la migration SQL dans Supabase SQL Editor. Ne mettez jamais la clé `service_role` dans le frontend.

## Périmètre

Cette phase couvre uniquement Clients et Articles. Factures, devis, bons de livraison, avoirs, paiements, dépenses et statistiques avancées restent réservés aux phases suivantes.
