# Full Daily

Personal and family daily management platform built with Next.js (App Router), Bun, PostgreSQL (Docker), Prisma (modular schema files in `public`), Tailwind CSS, shadcn/ui, React Hook Form, Zod, and Zustand.

## Modules

- **core**: Users, dual-mode authentication (Web HttpOnly cookies + Bearer JWT/refresh tokens for future Android app), and family households.
- **meals** *(Phase 1)*: Weekly meal calendar (personal or shared with household), with optional recipe references ready for future shopping lists and pantry matching.
- **expenses** *(Planned)*: Personal and shared finance tracking.
- **activities** *(Planned)*: Personal and family tasks and schedules.

## Local Development

```bash
docker compose up -d
bun install
bunx prisma migrate dev
bun run db:seed
bun run dev
```

- Web & API: `http://localhost:3000`
- pgAdmin 4 (Live Visual ER Diagrams): `http://localhost:5050`
- PostgreSQL: `localhost:5434` (see `.env.example`)
