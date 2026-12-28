# Database Diagrams Guide

Full Daily stores all PostgreSQL tables in the single default `public` schema (mirroring SQL Server's `dbo` so every table appears in one flat list), while keeping Prisma models (`prisma/schema/core.prisma`, `prisma/schema/meals.prisma`) and saved pgAdmin ER diagrams logically separated by module.

## 1. Live Tables & Saved ER Diagrams in pgAdmin 4 (Docker)

pgAdmin 4 is included in `docker-compose.yml` and runs locally at:

- **URL**: `http://localhost:5050` (localhost-only, single-user dev mode — no login wall, pre-connected to `fulldaily`).

### Browse all tables in one flat list

1. Make sure Docker containers are running:
   ```bash
   docker compose up -d
   ```
2. Open **`http://localhost:5050`**.
3. Expand **Full Daily -> Full Daily (PostgreSQL) -> Databases -> fulldaily -> Schemas -> public -> Tables**.
4. Right-click any table -> **View/Edit Data -> All Rows** to inspect or edit records.

### Open saved per-module ER Diagrams

1. Click **`fulldaily`** -> top menu **Tools -> ERD Tool**.
2. Click the folder icon (**Load Project**), enter `/var/lib/pgadmin/storage/`, and select:
   - `core.pgerd` (Users, Auth, Households)
   - `meals.pgerd` (Meal Calendars, Entries, Recipes)
   - `full-daily-all.pgerd` (Complete database)

Copies are also versioned in `docs/erd/`.
