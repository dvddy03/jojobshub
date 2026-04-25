# JOJ Ops Hub

Socle initial du projet `JOJ Ops Hub`, une plateforme de coordination operationnelle pour evenements multi-sites, construite avec `Next.js`, `Supabase` et ciblee pour un deploiement sur `Vercel`.

## Stack retenue

- `Next.js` pour l'application web
- `TypeScript` pour un code plus robuste
- `Supabase Auth` pour l'authentification
- `Supabase Postgres` pour la base de donnees
- `Supabase Realtime` pour le temps reel
- `Supabase Storage` pour les pieces jointes et rapports
- `Vercel` pour l'hebergement web

## Ce qui est deja en place

- une page d'accueil `JOJ Ops Hub`
- une zone protegee `/protected`
- l'integration de base `Supabase SSR`
- un premier schema SQL dans [supabase/migrations/202604250001_initial_schema.sql](/c:/Users/Admin/Desktop/AWS/JOJ2/supabase/migrations/202604250001_initial_schema.sql)
- une base de styles et de composants pour continuer vite

## Prerequis

- `Node.js` 22+
- un compte `Supabase`
- un compte `Vercel`

## Installation locale

```bash
npm install
cp .env.example .env.local
npm run dev
```

L'application sera ensuite accessible sur `http://localhost:3000`.

## Variables d'environnement

Renseigne ces variables dans `.env.local` :

```env
NEXT_PUBLIC_APP_NAME=JOJ Ops Hub
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

`SUPABASE_SERVICE_ROLE_KEY` est reserve aux traitements serveur. Ne jamais l'exposer dans le navigateur.

## Mise en place Supabase

1. Cree un projet Supabase.
2. Recupere `Project URL` et `Publishable key`.
3. Copie les valeurs dans `.env.local`.
4. Ouvre l'editeur SQL Supabase.
5. Execute le contenu de [supabase/migrations/202604250001_initial_schema.sql](/c:/Users/Admin/Desktop/AWS/JOJ2/supabase/migrations/202604250001_initial_schema.sql).

## Structure utile

- [app](/c:/Users/Admin/Desktop/AWS/JOJ2/app)
- [components](/c:/Users/Admin/Desktop/AWS/JOJ2/components)
- [lib/supabase](/c:/Users/Admin/Desktop/AWS/JOJ2/lib/supabase)
- [supabase/migrations](/c:/Users/Admin/Desktop/AWS/JOJ2/supabase/migrations)

## Commandes utiles

```bash
npm run dev
npm run build
npm run lint
npm run typecheck
```

## Suite recommandee

Les prochaines etapes naturelles sont :

1. brancher la base Supabase reelle
2. creer les ecrans `incidents`, `sites`, `equipes`
3. ajouter la file offline locale avec `IndexedDB`
4. brancher les exports journaliers
5. preparer l'environnement `preview` puis `production` sur Vercel
