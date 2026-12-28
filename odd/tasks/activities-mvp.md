# Activities Module MVP
- **Objective**: Implement personal and family Activities module (`activity_lists`, `activity_categories`, `activities`) in `public` via `prisma db push`, decoupled REST API (`/api/v1/activities/*`), mobile-first Spanish UI with shared Sidebar navigation, and updated pgAdmin ER diagrams.
- **Branch**: `feat/activities-mvp` | **Delivery strategy**: `ask-on-risk` | **Test runner**: `bun test` | **Engram mirror**: `pending`

## Specs

- **S1 (Prisma Workflow)**: "vamos con tu recomendación pero tu siempre vas hacer los comandos de prisma."
  - Acceptance: Schema synced via `bunx prisma db push && bunx prisma generate` (no new migration folders created during this dev phase).
- **S2 (Mandatory Fields & Priorities)**: "Las actividades tocaria categorizar, por ejemplo, ejercicio, tareas y otras cosas..." / "Las activiades con List_id y category_id no son opcionales. Debemos tener 3 tipos de prioridades, fecha y hora debe sern tambien obligatorias"
  - Acceptance: `activities` enforces NOT NULL `list_id`, NOT NULL `category_id`, 3-level `ActivityPriority` (`LOW`, `MEDIUM`, `HIGH`), and NOT NULL `scheduled_at` (date + time) in both PostgreSQL/Prisma and Zod.
- **S3 (Private vs Household Security & Android-Ready API)**:
  - Acceptance: `/api/v1/activities/{lists,categories,lists/[listId]/items,items/[activityId]}` enforce `PRIVATE` vs `HOUSEHOLD` access, prevent cross-tenant private `category_id` attachment, validate UUID route params, and support Web cookies + Bearer JWT.
- **S4 (Mobile-First Spanish UI & Shared Sidebar)**:
  - Acceptance: `AppShell` supports seamless navigation between `/meals` and `/activities` (desktop sidebar, mobile Sheet drawer, mobile bottom bar); all UI labels and Zod form errors in neutral Spanish; 0px horizontal overflow at 375px.
- **S5 (ER Diagrams & Verification)**:
  - Acceptance: `activities.pgerd` and updated `full-daily-all.pgerd` saved in `docs/erd/` and pgAdmin storage; `bun test`, `tsc`, `eslint`, `next build`, `impeccable detect`, visual QA, and independent security verifier pass.

## Tasks

- [x] **T1** (`S1`, `S2`) — Route: inline — `prisma/schema/activities.prisma` + `core.prisma` relations + `prisma db push` + `seed.ts`. Commit: `2742c7a`.
- [x] **T2** (`S2`, `S3`) — Route: inline — `/api/v1/activities/*` schemas, service with list/category/assignee guards, route handlers, and `activities.test.ts`. Commit: `2c164ab` (security revalidation fix: `cf49c39`).
- [x] **T3** (`S4`) — Route: inline — Reusable `AppShell` navigation + Zustand `activities-store.ts` + mobile-first Spanish `/activities` UI & RHF/Zod dialogs. Commit: `e31c999`.
- [x] **T4** (`S5`) — Route: inline — `activities.pgerd` & `full-daily-all.pgerd` + full checks + visual QA + independent security verification (PASS). Commit: `9b9c6cb`.
- [x] **T5** (`S4`, `S3`) — Route: inline — Animated live countdown board (`Cronómetro` default view with `motion`, rolling digits, radial sweep, strict chronological order, filters) + unified `GET /api/v1/activities/items` API + security verification (PASS). Commit: `eea3609`.
- [x] **T6** (`S4`) — Route: inline — Surface overdue uncompleted items in `Por listas` (`Vencidas` tab + count + overdue banner + top ordering) and separate visual grammar for Estado, Prioridad, and Categoría across both views. Commit: `41b3896`.
- [x] **T7** — Route: inline — Colocate screen components/stores/lib under `src/app/<screen>/_*`, extract `src/shared/{ui,components,lib}`, update `components.json` and all imports. Commit: recorded in T7 commit.

## Log

- **L1 (2026-12-28)**: "hacer cual crees que seria el mas sencillo de implementar y cual seria el plan"
- **L2 (2026-12-28)**: "Las actividades tocaria categorizar, por ejemplo, ejercicio, tareas y otras cosas... por cierto es buena idea haer migraciones? o creamos la tablas con sql puro y cuando este casi terminado el sistema pasamos a migraciones, porque ahora estamos en las fases iniciales y llenarme de migraciones no me agrada mucho esa idea"
- **L3 (2026-12-28)**: "vamos con tu recomendación pero tu siempre vas hacer los comandos de prisma. Las activiades con List_id y category_id no son opcionales. Debemos tener 3 tipos de prioridades, fecha y hora debe sern tambien obligatorias"
- **L4 (2026-12-28)**: "me gusta, pero debemos hacerlo mas dinamico, tendriamos que tener una pantalla para mostrar las actividades que van a ocurrir como un cronometro desendente. Todas las actividades sin orden de prioridad y con filtros, que sea animado, con mucha animación. Se entiende lo que te digo?" -> "si me gusta. hagamoslo"
- **L5 (2026-12-28)**: "perfecto en cronometro esta bien, pero en por listas no aparece las que ya pasaron la fecha estableciada y no an sido culminadas. hay que arreglar eso. Tambien entre categorias y progreso no se distingue cual es cual que representan cada 1, mira con impeccable y arregla eso o dame un diseño para esa seccion mas amigable para el usuario."
- **L6 (2026-12-28)**: "Me gusta, ahora quiero cambios en la trazabilidad del proyecto, soy mas del estilo que su pantalla tenga sus componentes y sis librerias se me hace mas facil recorrer el proyecto de esa manera y componentes, librerias ademas ui compartida aparte se entiende?" -> "me va esta arquitectora"
