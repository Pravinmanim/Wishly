# Wishly

Phase 0 project setup only: React + Vite + TypeScript (strict), Tailwind CSS, ESLint, Prettier, and Vitest in `apps/web/`.

No Wishly application features, routing, authentication, database schema, Supabase client, AI integration, or payment features are implemented in this phase.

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
        ├── package.json
        ├── package-lock.json
        ├── tsconfig.json
        ├── tsconfig.app.json
        ├── tsconfig.node.json
        ├── vite.config.ts
        ├── eslint.config.js
        ├── .prettierrc
        ├── .prettierignore
        └── src/
            ├── main.tsx
            ├── App.tsx
            ├── App.test.tsx
            ├── index.css
            ├── vite-env.d.ts
            └── test/
                └── setup.ts
```

## Setup

Install dependencies from `apps/web/`:

```powershell
Set-Location apps/web
npm install
```

## Environment Variables

Copy variable names from the root `.env.example` when backend phases begin. Do **not** commit any real `.env` file or secret.

- **Web app (public client-side values):** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Place local values in `apps/web/.env.local` (ignored by Git). Never store secrets in `VITE_*` variables because Vite bundles them into client-side JavaScript.
- **Server-only Edge Function secrets:** `SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY`, and `ALLOWED_ORIGIN`. Configure these only in server/Edge Function secrets, never in `apps/web/.env*` or Git.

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
