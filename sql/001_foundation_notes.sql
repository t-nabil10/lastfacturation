-- ============================================================================
-- FacturationPro — Phase 1 (Fondation) : Note d'architecture SQL / Supabase
-- ============================================================================
-- Aucune table métier (clients, articles, factures, devis, bons de livraison,
-- avoirs, transactions) n'est créée ni stockée de manière centralisée.
--
-- Conformément au principe de confidentialité local-first :
-- 1. Les données clients et commerciales restent sous le contrôle de l'utilisateur.
-- 2. Aucun système de comptes clients Email/Mot de passe n'est introduit.
-- 3. Aucun nouveau système de licences n'est inventé durant cette Phase 1.
--
-- Ce fichier servira ultérieurement (avec autorisation explicite) à versionner
-- uniquement les scripts SQL approuvés (ex. opérations techniques autorisées,
-- journalisation minimale ou politiques RLS dédiées).
-- ============================================================================

-- Aucun script DDL à exécuter pour la Phase 1 (Fondation).
SELECT 'FacturationPro Phase 1: aucun schéma centralisé requis.' AS status;
