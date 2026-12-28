# Foundation & Weekly Meal Calendar MVP
- **Objective**: Bootstrap Full Daily (Next.js + Bun + Docker Postgres + ChartDB + Prisma multi-schema `core`/`meals` + Tailwind/shadcn/ui + RHF/Zod + Zustand) and deliver Phase 1: decoupled Web/Android Auth + Households API and Weekly Meal Calendar API & UI.
- **Branch**: `feat/meal-calendar-mvp` | **Delivery strategy**: `ask-on-risk` | **Test runner**: `bun test` | **Forecast**: ~1,200 authored lines | **Engram mirror**: `pending (project full-daily not yet initialized in Engram store)`

## Specs

- **S1 (Stack & Infrastructure)**: "vamos a crear una aplicación personal en nextjs con un gestor de paquetes bum. la aplicacion va a servir para manejar gastos, actividades, calendario para comidas en la semana, usaremos postgres con prisma, tailwind, chadcn. react hook form, zod, zustand para manejo de estados. Para la base de datos usaremos docker."
  - Acceptance: Next.js App Router + TypeScript + Tailwind + shadcn/ui + RHF + Zod + Zustand managed by Bun; PostgreSQL 16 in Docker (`5434:5432`) with Prisma multi-schema (`core`, `meals`).
- **S2 (Visual DB Diagrams)**: "Quiero armar esta base de dato como si tuviera database diagram como lo tiene slq server. Quiero diagramas de cada aplicativo para ver como se estructura la base y como esta dividido para poder tomar decisiones." / "si vamos con chartDB en docker y arrancamos."
  - Acceptance: PostgreSQL separated into schemas (`core`, `meals`), ChartDB running in Docker (`8085:80`), and `docs/database-diagrams.md` documenting ChartDB and DBeaver setup.
- **S3 (Multi-user Family & Visibility)**: "va a tener varios usuarios de la familia. y hay que hacer que pueda comprartirse varias cosas o el usuario cree lo suyo, por ejemplo quiero compartir el calendario para las comidas, pero ellos pueden tener sus propios gastos o actividades."
  - Acceptance: `core` schema supports users, households, memberships, and invitations; resources support `PRIVATE` (owner-only) vs `HOUSEHOLD` (shared with family members) with enforced server-side access checks.
- **S4 (API Ready for Future Android App)**: "Por cierto tenemos que tener una api porque a futuro voy hacer la aplicacion disponible para android."
  - Acceptance: Versioned REST API under `/api/v1/*` with decoupled domain services, Zod validation, and dual-mode auth (`Authorization: Bearer` JWT + `refresh_tokens` rotation for mobile, `HttpOnly` cookies for web).
- **S5 (Weekly Meal Calendar MVP — Optional Recipes)**: "Lo primero que vamos a implementar es el calendario para comidas en la semana." / "las recetas seria opcional de momento porque a futuro quiero hacer las lista de compras y con la lista ver que puedo cocinar con las compras que hice."
  - Acceptance: Weekly calendar CRUD (`meal_calendars`, `meal_entries`, minimal `recipes` anchor) allowing free-text `custom_title` without requiring a recipe (DB CHECK + Zod invariant), 7-day × 4-slot UI powered by Zustand + RHF + Zod + shadcn/ui.
- **S6 (Verification & Safety)**:
  - Acceptance: `bun test`, `bunx tsc --noEmit`, `bun run lint`, `bun run build`, live API smoke test, and independent security verification for auth/household guards.

## Tasks

- [x] **T1** (`S1`, `S2`) — Route: inline — Project scaffold (Next.js + Bun + shadcn/ui), Docker (`postgres` + `chartdb`), Prisma multi-schema (`core`, `meals`), seed, `/api/v1/health`, `docs/database-diagrams.md`. Commit: `bc676ae`. Risk: none (dev infrastructure/bootstrap).
- [x] **T2** (`S3`, `S4`) — Route: inline — Decoupled `core` Auth (Web cookies + Android Bearer JWT/refresh tokens) & Households API (`/api/v1/auth/*`, `/api/v1/households/*`) + tests. Commit: `47b657c`. Risk: item 2 (authentication, JWT/refresh token rotation, household membership guards).
- [x] **T3** (`S3`, `S4`, `S5`) — Route: inline — Weekly Meal Calendar API (`/api/v1/meals/*`) with Private vs Household authorization + tests. Commit: `17591cd`. Risk: item 2 (private vs household meal calendar authorization).
- [x] **T4** (`S1`, `S5`, `S6`) — Route: inline — Auth pages (`/login`, `/register`) & Weekly Meal Calendar UI (`/meals`) with Zustand + RHF + Zod + shadcn/ui + API hardening + end-to-end verification (`bun test` 11/11, `tsc`, `eslint`, `next build`, live smoke check on `:3005`, ChartDB HTTP 200 on `:8085`). Commit: `96211a9` + security fix commit. Risk: item 2 (independent security verifier passed after fixing `recipeId` cross-tenant check, atomic refresh rotation, and malformed JSON 400).

## Log

- **L1 (2026-12-28)**: "vamos a crear una aplicación personal en nextjs con un gestor de paquetes bum. la aplicacion va a servir para manejar gastos, actividades, calendario para comidas en la semana, usaremos postgres con prisma, tailwind, chadcn. react hook form, zod, zustand para manejo de estados. Para la base de datos usaremos docker. Quiero armar esta base de dato como si tuviera database diagram como lo tiene slq server. Quiero diagramas de cada aplicativo para ver como se estructura la base y como esta dividido para poder tomar decisiones. Lo primero que vamos a implementar es el calendario para comidas en la semana. Por cierto tenemos que tener una api porque a futuro voy hacer la aplicacion disponible para android. Preguntas?"
- **L2 (2026-12-28)**: "va a tener varios usuarios de la familia. y hay que hacer que pueda comprartirse varias cosas o el usuario cree lo suyo, por ejemplo quiero compartir el calendario para las comidas, pero ellos pueden tener sus propios gastos o actividades. Se entiende?"
- **L3 (2026-12-28)**: "las recetas seria opcional de momento porque a futuro quiero hacer las lista de compras y con la lista ver que puedo cocinar con las compras que hice."
- **L4 (2026-12-28)**: "me parece bien pero que aplicativo podemos usar para ver los diagramas y sus conecciones como lo hace sql server? me gusta algo visual y no tablas unidas a otras. se entiende?" -> "si vamos con chartDB en docker y arrancamos."
- **L5 (2026-12-28)**: Installed Bun 1.5.0, initialized `main` branch, created `feat/meal-calendar-mvp`. Ports `5432` and `5433` already occupied on host; assigned `5434:5432` for Postgres and `8085:80` for ChartDB.
- **L6 (2026-12-28)**: Independent security verifier (`b1fb3962-f20b-4b5f-a18d-2b93e4997be0`) reported 3 blockers: (1) cross-tenant `recipeId` IDOR on meal entries, (2) non-atomic refresh token rotation race, (3) malformed JSON returning 500. Fixed all 3 in one batch with regression tests (`bun test` 11/11 pass, `tsc`, `eslint`, `next build` green).
- **L7 (2026-12-28)**: "hagamos el commit y push y puedes configurarlo? porque me dice que importe la base de datos y no entiendo bien de como va eso" — Added `bun run db:chartdb` (full and per-schema ChartDB JSON exporter with clipboard copy) and pushed `main` + `feat/meal-calendar-mvp` to `origin`.
- **L8 (2026-12-28)**: "vamos con pgadmin 4 y borremos el que tenemos que no me convenció" — Removed ChartDB (container, compose service, export scripts, JSON snapshots) and added pre-configured pgAdmin 4 (`dpage/pgadmin4:latest` on `127.0.0.1:5050:80`) with live `servers.json` + `.pgpass` auto-connect.
