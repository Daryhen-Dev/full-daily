# Database Diagrams Guide

Full Daily separates PostgreSQL into domain schemas (`core`, `meals`, and later `expenses`, `activities`), mirroring SQL Server Database Diagrams so each module can be inspected independently.

## 1. Live Visual ER Diagrams with pgAdmin 4 (Docker)

pgAdmin 4 is included in `docker-compose.yml` and runs locally at:

- **URL**: `http://localhost:5050` (localhost-only, single-user dev mode — no login wall, pre-connected to `fulldaily`).

### Open an ER Diagram per module

1. Make sure Docker containers are running:
   ```bash
   docker compose up -d
   ```
2. Open **`http://localhost:5050`**.
3. In the left sidebar, expand **Full Daily -> Full Daily (PostgreSQL) -> Databases -> fulldaily -> Schemas**.
4. Right-click **`core`** or **`meals`** -> **ERD For Schema** (or right-click **`fulldaily`** -> **ERD For Database** to see all schemas together).

Because pgAdmin 4 reads live from PostgreSQL, any new Prisma migration (`bunx prisma migrate dev`) shows up immediately on refresh — no manual exports or imports required.

## 2. Optional Desktop Client (DBeaver Community)

If you also want a desktop SQL client, connect to PostgreSQL using:

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5434` |
| Database | `fulldaily` |
| Username | `fulldaily` |
| Password | `fulldaily_dev_password` |
