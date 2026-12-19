# Wishly

Phase 1 frontend implementation: React + Vite + TypeScript (strict), Tailwind CSS v4, React Router, Zod env validation, Supabase client (PKCE Google OAuth), protected routes, basic responsive app shell, and static draft Privacy/Terms pages in `apps/web/`.

Database migrations (including `profiles`, `handle_new_user()`, RLS, and column-level grants) are **not** included or executed yet — they are gated on separate approval. Proposals P1–P7 remain deferred and unapproved.

## Requirements

- Node.js (blueprint specifies Node LTS; check compatibility if using a newer release)
- npm
- Git

## Project Structure

```text
Wishly/
├── .env.example          # Environment variable names only (no values)
├── .gitignore            # Ignores build output, dependencies, and .env files (.env.example stays tracked)
├── README.md
└── apps/
    └── web/              # React + Vite + TypeScript app
        ├── index.html
        ├── vercel.json   # SPA rewrite + baseline security headers
        ├── package.json
        ├── package-lock.json
        ├── public/
        │   └── favicon.svg
        ├── tsconfig.json
        ├── tsconfig.app.json
        ├── tsconfig.node.json
        ├── vite.config.ts
        ├── eslint.config.js
        ├── .prettierrc
        ├── .prettierignore
        └── src/
            ├── app/              # AppShell, HomePage, DashboardPage, LegalPage, NotFoundPage
            ├── features/auth/    # PKCE OAuth, AuthProvider, ProtectedRoute, Login, Callback
            ├── lib/              # env validation, typed Supabase client, interim DB types
            ├── styles/           # Tailwind v4 theme tokens
            ├── test/             # Vitest setup
            ├── App.tsx
            ├── App.test.tsx
            ├── index.css
            ├── main.tsx
            └── vite-env.d.ts
```

## Setup

Install dependencies from `apps/web/`:

```powershell
Set-Location apps/web
npm install
```

## Environment Variables

Copy variable names from the root `.env.example`. Do **not** commit any real `.env` file or secret.

- **Web app (public client-side values):** `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Place local development values in `apps/web/.env.local` (ignored by Git). Use only a Supabase publishable key (`sb_publishable_...`). **Never** place `sb_secret_...`, `service_role`, AI API keys, or OAuth client secrets in `VITE_*` variables because Vite bundles them into public client-side JavaScript.
- **Server-only Edge Function secrets:** `SUPABASE_SERVICE_ROLE_KEY` (or `sb_secret_...`), `AI_API_KEY`, and `ALLOWED_ORIGIN`. Configure these only in server/Edge Function secrets, never in `apps/web/.env*` or Git.

## Authentication Flow (PKCE)

- `@supabase/supabase-js` is configured with `flowType: 'pkce'` and `detectSessionInUrl: false` to prevent duplicate automatic and manual code exchanges.
- `/auth/callback` performs a single-flight `exchangeCodeForSession(code)` call (safe under React `StrictMode`), strips query parameters, and redirects to a validated `/app` path stored in `sessionStorage`.
- If `apps/web/.env.local` is missing or the `profiles` table/trigger is not yet applied on `wishly-dev`, the app displays a clear setup/pending state instead of crashing or bypassing auth/RLS.

## Available Scripts

Run these commands inside `apps/web/`:

```powershell
npm run dev           # Start Vite dev server
npm run build         # Type-check project references and build production bundle
npm run preview       # Preview production build locally
npm run typecheck     # Run TypeScript checks (tsc -b --noEmit)
npm run lint          # Run ESLint
npm run format        # Format files with Prettier
npm run format:check  # Check formatting with Prettier
npm run test          # Run Vitest in watch mode
npm run test:run      # Run Vitest once
```
