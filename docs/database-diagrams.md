# Database Diagrams Guide

Full Daily separates PostgreSQL into domain schemas (`core`, `meals`, and later `expenses`, `activities`), mirroring SQL Server Database Diagrams so each module can be inspected independently.

## 1. Visual Diagrams with ChartDB (Docker)

ChartDB is included in `docker-compose.yml` and runs at:

- **URL**: `http://localhost:8085`

### Import your live PostgreSQL schemas into ChartDB

1. Make sure Docker containers are running:
   ```bash
   docker compose up -d
   ```
2. Open `http://localhost:8085` and click **New Diagram** -> **Import from Database** -> **PostgreSQL**.
3. ChartDB displays a metadata SQL query. Run that query against your local Postgres container (`localhost:5434`, database `fulldaily`, user `fulldaily`) using DBeaver or `psql`:
   ```bash
   docker exec -i full-daily-postgres psql -U fulldaily -d fulldaily -t -A -c "<PASTE_CHARTDB_QUERY>"
   ```
4. Paste the JSON output into ChartDB to get an interactive visual diagram where you can filter and organize tables by schema (`core`, `meals`).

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
