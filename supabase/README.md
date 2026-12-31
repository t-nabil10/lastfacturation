# Configuration Supabase — FacturationPro V2

1. Créez un projet Supabase.
2. Dans **Project Settings → API**, récupérez le Project URL et la clé publique `anon` / `publishable`.
3. Copiez `.env.example` vers `.env` et renseignez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
4. Dans **SQL Editor**, exécutez `migrations/202612310001_phase2_clients_articles.sql`.
5. Dans **Authentication → Providers**, activez Email et créez votre utilisateur administrateur depuis le tableau de bord Supabase (ne créez pas de comptes clients).
6. Redémarrez Vite après modification du `.env`.

Ne placez jamais `service_role` dans le frontend. Les tables ont RLS activé et chaque ligne est limitée à `auth.uid()`.

**État actuel de l'application :** les écrans Clients et Articles disposent d'un CRUD fonctionnel avec sauvegarde locale navigateur pour le mode de démonstration. Le schéma SQL est prêt pour Supabase, mais la synchronisation cloud et la connexion Auth ne sont pas activées tant que le projet et ses identifiants ne sont pas configurés et intégrés.
