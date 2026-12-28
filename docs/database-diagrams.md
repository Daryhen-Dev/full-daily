# Database Diagrams Guide

Full Daily separates PostgreSQL into domain schemas (`core`, `meals`, and later `expenses`, `activities`), mirroring SQL Server Database Diagrams so each module can be inspected independently.

## 1. Visual Diagrams with ChartDB (Docker) — One Command

ChartDB runs 100% in your browser at **`http://localhost:8085`** (it does not connect directly over TCP to PostgreSQL). Instead, it imports a single JSON snapshot of your database schema.

### Quick 3-step workflow

1. Export the live PostgreSQL metadata (this also copies the JSON straight to your clipboard):
   ```bash
   # All schemas (core + meals)
   bun run db:chartdb

   # Or one separate diagram per module (like SQL Server Database Diagrams):
   bun run db:chartdb core
   bun run db:chartdb meals
   ```
2. Open **`http://localhost:8085`** in your browser -> click **New Diagram** -> select **PostgreSQL**.
3. Skip running the SQL manually — go straight to the JSON input box, press **`Ctrl + V`** (or copy from `docs/chartdb-import.json`), and click **Import**.

Re-run `bun run db:chartdb` whenever you add a new Prisma migration.

## 2. Visual Diagrams + SQL Client with DBeaver (Optional, SSMS-style)

Connect DBeaver Community to PostgreSQL using:

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5434` |
| Database | `fulldaily` |
| Username | `fulldaily` |
| Password | `fulldaily_dev_password` |

Inside DBeaver, expand **Databases -> fulldaily -> Schemas -> `core` / `meals`**, right-click any schema or create a **Custom ER Diagram** (`ER Diagrams -> Create New ER Diagram`) and drag only the tables for one module onto the canvas.
