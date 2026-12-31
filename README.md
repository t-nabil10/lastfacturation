# FacturationPro — Phase 1 (Fondation)

Application SaaS PWA moderne de facturation et gestion commerciale conçue pour les petites entreprises, auto-entrepreneurs et vendeurs au Maroc.

- **Langue** : Français (`fr-MA`)
- **Devise** : Dirham marocain (`MAD` / `DH`)
- **Architecture** : React 19 + TypeScript + Vite + Vanilla CSS (design tokens centralisés) + `vite-plugin-pwa`
- **Confidentialité** : Architecture compatible **local-first**. Aucune donnée client, facture, produit ou transaction n’est stockée sur Supabase en Phase 1.

---

## Structure du projet

```text
facturationpro/
├── public/
│   ├── icons/                 # Icônes PWA (192, 512, maskable, apple-touch)
│   ├── favicon.svg
│   ├── offline.html           # Page de secours hors-ligne
│   ├── _headers               # En-têtes sécurité & cache Cloudflare Pages
│   └── _redirects             # Routage SPA Cloudflare Pages
├── sql/
│   └── 001_foundation_notes.sql
├── src/
│   ├── app/                   # App, router et providers (Auth, Settings, Toast)
│   ├── components/
│   │   ├── dashboard/         # KPIs, graphique démo, activité, documents récents
│   │   ├── layout/            # AppShell, Sidebar, Topbar, MobileNav, RouteGuards, ErrorBoundary, UpdatePrompt
│   │   └── ui/                # BrandLogo, Button, Badge, Card, PageHeader, DemoBanner, Skeleton
│   ├── config/                # env.ts, roles.ts, navigation.ts
│   ├── data/
│   │   ├── demo/              # Données de démonstration isolées
│   │   └── repositories/      # Contrats local-first pour les phases futures
│   ├── pages/                 # Login, Dashboard, Placeholders, Settings, Unauthorized, NotFound
│   ├── services/
│   │   ├── auth/              # Adaptateur d'accès (sans email/mot de passe client)
│   │   ├── storage/           # Adaptateur localStorage typé
│   │   └── supabase/          # Client public anon uniquement (désactivé si non configuré)
│   ├── styles/                # tokens.css, global.css, layout.css, components.css
│   ├── types/
│   └── utils/                 # Formatage DH, dates, nombres, initiales
├── .env.example
├── index.html
└── vite.config.ts
```

---

## Installation & développement local

Prérequis : **Node.js 20+** et **npm**.

```bash
cd facturationpro
npm install
cp .env.example .env   # Optionnel : laissez Supabase vide pour le mode local
npm run dev
```

Ouvrez l’URL affichée dans le terminal (par défaut `http://localhost:5173`).

---

## Tests & build de production

```bash
npm run lint       # Analyse statique Oxlint
npm run build      # Vérification TypeScript (tsc -b) + build Vite + génération PWA (sw.js, manifest)
npm run preview    # Prévisualisation locale du build de production (avec service worker)
```

À vérifier dans le navigateur :
1. Écran de connexion `/connexion` : test du formulaire d’accès autorisé et entrée via **Mode démonstration** (Administrateur, Gestionnaire ou Vendeur).
2. Navigation protégée et filtrée selon le rôle (ex. le rôle *Vendeur* masque *Avoirs*, *Vendeurs*, *Statistiques* et *Paramètres*).
3. Réduction/extension du menu latéral desktop et navigation mobile (menu tiroir + barre inférieure).
4. Tableau de bord : présence claire du bandeau **Données de démonstration**.
5. Pages de modules à venir : affichage des placeholders sans faux workflows.
6. Paramètres : enregistrement local du profil entreprise (ICE, IF, RC, Patente), préférences, devise (`DH`) et onglet langue (*Français* actif).
7. PWA : inspection DevTools → *Application* → *Manifest* & *Service Workers*.

---

## Variables d’environnement

Voir [`.env.example`](.env.example).

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `VITE_APP_NAME` | Non | Nom affiché (`FacturationPro` par défaut) |
| `VITE_APP_VERSION` | Non | Version affichée (`0.1.0-fondation`) |
| `VITE_APP_ENV` | Non | `development`, `staging` ou `production` |
| `VITE_SUPABASE_URL` | Non | URL publique du projet Supabase (opérations autorisées futures) |
| `VITE_SUPABASE_ANON_KEY` | Non | Clé publique `anon` uniquement — **jamais de clé `service_role`** |

---

## Déploiement sur GitHub

```bash
git init
git add .
git commit -m "feat: FacturationPro Phase 1 foundation"
git branch -M main
git remote add origin https://github.com/<utilisateur>/<depot>.git
git push -u origin main
```

---

## Déploiement sur Cloudflare Pages

1. Connectez votre dépôt GitHub dans **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Paramètres de build :
   - **Framework preset** : `Vite`
   - **Build command** : `npm run build`
   - **Build output directory** : `dist`
3. Ajoutez vos variables d’environnement `VITE_*` si nécessaire (aucun secret `service_role`).
4. Déployez : les fichiers `public/_redirects` (SPA) et `public/_headers` (sécurité & cache `sw.js`) sont automatiquement inclus dans `dist/`.

---

## Périmètre Phase 1 (Fondation)

Inclus : design system, layout responsive, auth interface + rôles, tableau de bord démo, 10 entrées de navigation avec placeholders propres, paramètres locaux, fondation PWA (`registerType: 'prompt'`).

Non inclus (réservés aux phases suivantes après validation explicite) : CRUD clients/articles, facturation réelle, génération PDF, calculs métier avancés, comptes clients email/mot de passe, système de licences.
