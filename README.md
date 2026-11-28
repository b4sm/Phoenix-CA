# Phoenix CA

Phoenix CA is an agent-based compromise assessment platform for security and incident response teams. It brings endpoint inventory, scan history, and detections into one dashboard. YARA-X matches rule patterns against endpoint artifacts. Hayabusa analyzes Windows event logs. Analysts can review results by host or scan, inspect the context behind a finding, and export matching records for follow-up.

The project contains a Next.js dashboard, a FastAPI backend, a Rust endpoint agent, and a Docker Compose configuration. A repeatable demo dataset lets you evaluate the dashboard with synthetic hosts, findings, and scan histories without connecting endpoints.

## What you can do

| Workspace | Purpose |
| --- | --- |
| **Dashboard** | Review endpoint counts, detections in the last 24 hours, severity breakdowns, a 30-day detection trend, recent activity, and a live results feed. |
| **Agents** | View endpoint inventory, connection state, platform, category, last-seen time, and scan activity. |
| **Scans** | Review individual scan records, summary counts, and streamed logs for active scans. This view also presents recurring scan definitions. |
| **Rules & Packages** | Review the YARA rule catalog and Hayabusa package catalog. Artifact metadata lives in PostgreSQL and file contents live in object storage. |
| **Detections** | Review individual findings or group them by scan or hostname. Filter by severity and detection engine, search messages, and export results. |
| **Settings** | Review platform tool settings. Updating platform-wide settings requires an administrator account. |

A rule match is evidence to review. Start with the detection time, host, scan, engine, severity, message, and available context. Corroborate findings against the original evidence before concluding that an endpoint was compromised.

## Architecture

```mermaid
flowchart LR
    analyst["Analyst browser"] -->|"HTTPS"| proxy["Nginx"]
    proxy -->|"Dashboard pages"| web["Next.js dashboard"]
    proxy -->|"REST, dashboard WebSocket, scan logs"| api["FastAPI"]
    endpoint["Rust agent on a managed endpoint"] -->|"Detection results and status"| api
    api --> db[("PostgreSQL")]
    api --> cache[("Redis")]
    api --> files[("MinIO")]
    worker["Celery worker"] -->|"Job queue and results"| cache
    worker -->|"Build artifacts"| files
```

| Component | Responsibility |
| --- | --- |
| **Next.js 14 and React 18** | Dashboard and analyst workspaces. TypeScript, Tailwind CSS, SWR, and Recharts provide the UI, data fetching, and charts. |
| **FastAPI and SQLAlchemy** | REST API, authentication, detection ingestion, live notifications, scan streams, and the in-process recurring scheduler. Alembic manages schema revisions. |
| **Rust endpoint agent** | Reports endpoint presence and scan results. Its modules integrate YARA-X and Hayabusa with platform-specific assessment logic. |
| **PostgreSQL 16** | Durable records for users, endpoints, scans, detections, schedules, settings, and artifact metadata. |
| **Redis 7** | Short-lived endpoint presence, scheduler coordination, and Celery broker and result storage. |
| **MinIO** | S3-compatible storage for YARA rules, Hayabusa packages, and agent build artifacts. |
| **Celery** | Background artifact builds. The recurring scan scheduler runs inside FastAPI. |
| **Nginx** | Terminates TLS, routes frontend and backend traffic, upgrades WebSocket connections, and forwards scan event streams without buffering. |

### How a result reaches the dashboard

```mermaid
sequenceDiagram
    participant E as Managed endpoint
    participant A as FastAPI
    participant P as PostgreSQL
    participant D as Analyst dashboard

    E->>A: Report a detection or scan status
    A->>P: Persist the detection or update scan status
    A-->>D: Push a live dashboard event
    D->>A: Request history, filters, or grouped results
    A->>P: Query stored findings
    P-->>A: Return matching records
    A-->>D: Return findings and summaries
```

The dashboard WebSocket carries live notifications. A separate server-sent events (SSE) stream carries progress and log messages for an active scan. Historical review and exports use the REST API and PostgreSQL. An agent’s stored status can outlive its connection. The scheduler checks actual connection state before dispatching assessments.

## Requirements

| Use | Requirements |
| --- | --- |
| Local demo | A running Docker daemon, Docker Compose with support for the `!override` tag, a browser, and free loopback ports 80 and 443. The commands below use a POSIX shell. |
| Local TLS | OpenSSL if you need to generate a development certificate. Nginx reads `server.crt` and `server.key` from `infra/nginx/certs/`. |
| Frontend development | Node.js 20, matching the frontend Dockerfile, and npm. `frontend/package-lock.json` pins the dependency tree. |
| Backend development | Python 3.12, matching the backend Dockerfile, plus PostgreSQL, Redis, and MinIO for runtime checks. |
| Building images | Registry and package repository access. The backend image also installs the Rust and Zig build tooling used by the worker image. |

## Run the dashboard with synthetic data

Use a fresh local copy or a disposable Docker environment. Keep the demo on the local machine and use only its seeded records. Run the following from the project root.

1. Create `.env` if it does not exist, then replace the template values for `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `MINIO_ROOT_PASSWORD`, `SECRET_KEY`, and `AGENT_PSK` with unique values. Keep the file local. The demo uses same-origin requests through Nginx.

   ```bash
   test -e .env || cp .env.example .env
   mkdir -p infra/nginx/certs
   if [ ! -e infra/nginx/certs/server.crt ] && [ ! -e infra/nginx/certs/server.key ]; then
     bash infra/nginx/gen-certs.sh
   fi
   ```

   If the certificate directory already has a pair, use a certificate you control and trust for the hostname you open. The development generator produces a self-signed certificate for `localhost` and `127.0.0.1`.

2. Save the following as `compose.local.yml` beside `docker-compose.yml`. It binds the proxy to loopback and removes the host port mappings for MinIO. PostgreSQL, Redis, MinIO, the backend, and the frontend communicate inside Compose.

   ```yaml
   services:
     nginx:
       ports: !override
         - "127.0.0.1:80:80"
         - "127.0.0.1:443:443"
     minio:
       ports: !override []
   ```

3. Start the dashboard services, apply migrations, and load the fixtures. The demo needs no Celery worker or connected agents.

   ```bash
   docker compose -f docker-compose.yml -f compose.local.yml up -d --build nginx
   docker compose -f docker-compose.yml -f compose.local.yml exec backend alembic upgrade head
   docker compose -f docker-compose.yml -f compose.local.yml exec backend python -m app.seed
   ```

4. Open `https://localhost/` and sign in with the local demo administrator shown by the seed command when it first creates the account. The seeder preserves an existing administrator account and refreshes its own fixture records. Use the seed account in a disposable demo environment.

5. Open **Detections**, select the host grouping, and expand a host to inspect findings by severity and engine. Switch to the scan grouping to compare findings associated with one assessment. Use **Scans** to compare completed, running, aborted, and failed records. The live feed can be empty when working only with fixtures because the fixtures are inserted into storage.

Use these commands to check the API and inspect service health.

```bash
curl -fsS --cacert infra/nginx/certs/server.crt https://localhost/api/health
docker compose -f docker-compose.yml -f compose.local.yml ps
docker compose -f docker-compose.yml -f compose.local.yml logs --tail=100 backend nginx
```

Stop the demo with `docker compose -f docker-compose.yml -f compose.local.yml down`. A normal stop preserves the named volumes.

## Data model

```mermaid
erDiagram
    AGENT ||--o{ SCAN : has
    AGENT ||--o{ DETECTION : reports
    SCAN ||--o{ DETECTION : contains
    AGENT ||--o{ AGENT_RULE : has
    YARA_RULE ||--o{ AGENT_RULE : assigned_through
    AGENT ||--o{ AGENT_HAYABUSA : has
    HAYABUSA_PACKAGE ||--o{ AGENT_HAYABUSA : assigned_through
```

- **Agent** records carry hostname, IP address, OS, architecture, category, status, last-seen time, and version. Typical states are `connected`, `idle`, `scanning`, and `disconnected`.
- **Scan** records belong to one agent and store start and finish times, status, and a result summary. States are `running`, `completed`, `aborted`, and `failed`.
- **Detection** records belong to a scan and an agent. They record timestamp, detection stage, severity, message, and optional JSON context. The primary detection stages are YARA and Hayabusa. The UI uses `critical`, `high`, `medium`, and `low` severity levels.
- **YARA rule** and **Hayabusa package** records point to artifacts in MinIO. The assignment tables link those items to agents.
- **Scheduled scan** records hold the recurrence interval, enabled state, scope, and last and next run times. Scope can be an agent list, a category, or all eligible agents.
- **User** records hold the account identity, password hash, active state, and role. **Platform configuration** stores platform-wide settings as key-value pairs.

PostgreSQL data, Redis data, and MinIO objects use the `pg_data`, `redis_data`, and `minio_data` named volumes. Keep PostgreSQL and MinIO backups together because database records reference objects. Live WebSocket connections and scan log queues are process-local. A persistent scan record is the source for historical review.

## API and live transport

The backend exposes Swagger UI at `/api/docs`, ReDoc at `/api/redoc`, and OpenAPI JSON at `/api/openapi.json`. Application routes use `/api/v1`. Authenticated REST requests use a bearer access token. The server checks route permissions under the `admin`, `analyst`, and `viewer` roles.

| Review task | Endpoint |
| --- | --- |
| Confirm that the API process responds | `GET /api/health` |
| Check the signed-in account | `GET /api/v1/auth/me` |
| Load dashboard statistics | `GET /api/v1/dashboard/stats` |
| Review endpoint inventory | `GET /api/v1/agents`, `GET /api/v1/agents/{agent_id}` |
| Review scan history and summaries | `GET /api/v1/scans`, `GET /api/v1/scans/{scan_id}` |
| Read an active scan stream | `GET /api/v1/scans/{scan_id}/stream` |
| Review individual or grouped findings | `GET /api/v1/detections`, `GET /api/v1/detections/by-scan`, `GET /api/v1/detections/by-host` |
| Export filtered findings | `GET /api/v1/detections/export` with `format=csv` or `format=json` |
| Review rule and package catalogs | `GET /api/v1/rules`, `GET /api/v1/hayabusa` |
| Review saved schedules and settings | `GET /api/v1/schedules`, `GET /api/v1/settings` |

The detections API supports agent and scan identifiers, severity, stage, date bounds, and message search. The flat listing is paginated. The backend applies the filters to exports. The dashboard builds its live WebSocket URL from the page’s origin, using `wss` for HTTPS.

## Configuration reference

Use [`.env.example`](.env.example) as the template and [`backend/app/core/config.py`](backend/app/core/config.py) as the backend settings reference. Compose supplies service-to-service addresses to the containers.

| Settings | What they control |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` | PostgreSQL initialization and the backend database connection. Compose constructs the connection URL from the PostgreSQL settings. |
| `REDIS_PASSWORD`, `REDIS_URL` | Redis authentication and the connection used for presence and scheduling. Compose constructs the backend Redis URL. |
| `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | Object-store authentication and endpoint. The Compose backend connects to `minio:9000`. |
| `MINIO_BUCKET_YARA`, `MINIO_BUCKET_HAYABUSA`, `MINIO_BUCKET_AGENTS` | Bucket names for rules, packages, and agent build artifacts. |
| `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS` | JWT signing and token lifetime. |
| `AGENT_PSK` | Shared secret used by the agent authentication design. Treat it as sensitive. |
| `NEXT_PUBLIC_API_URL`, `CORS_ORIGINS` | Frontend API origin and allowed browser origins for API requests. The Compose frontend builds with an empty API origin so Nginx handles same-origin requests. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Background queue and task-result addresses. Keep their Redis credentials consistent if operating the worker. |
| `ENVIRONMENT`, `LOG_LEVEL` | Backend runtime mode and logging verbosity. |

`NEXT_PUBLIC_API_URL` is resolved at frontend build time. The dashboard currently derives the WebSocket URL from the page, so `NEXT_PUBLIC_WS_URL` in the template does not override that URL. Nginx’s certificate paths are defined by [`infra/nginx/nginx.conf`](infra/nginx/nginx.conf). Changing the TLS environment variables alone does not update those paths.

## Project layout

| Path | Contents |
| --- | --- |
| [`frontend/`](frontend/) | Next.js application, analyst workspaces, dashboard components, API client, and shared UI types. |
| [`backend/app/api/v1/`](backend/app/api/v1/) | REST routing and handlers. |
| [`backend/app/models/`](backend/app/models/) and [`backend/alembic/`](backend/alembic/) | SQLAlchemy models and database migrations. |
| [`backend/app/ws/`](backend/app/ws/) | Live connections, detection broadcasts, and scan log queues. |
| [`backend/app/services/`](backend/app/services/) | Object storage and shared scan dispatch logic. |
| [`backend/app/worker/`](backend/app/worker/) | Celery background tasks. |
| [`backend/app/seed.py`](backend/app/seed.py) and [`backend/app/demo_seed.py`](backend/app/demo_seed.py) | Local administrator setup and repeatable synthetic records and artifacts. |
| [`agent/`](agent/) | Rust endpoint agent, detection tool adapters, protocol types, and platform-specific modules. |
| [`infra/`](infra/) | Nginx configuration, development certificate helper, and service setup files. |
| [`docker-compose.yml`](docker-compose.yml) and [`Makefile`](Makefile) | Service definitions and development shortcuts. |

For frontend-only work, run `npm ci` and `npm run dev` in `frontend/`. The Next.js development rewrite targets `http://localhost:8000` by default. A split development setup needs a same-origin WebSocket proxy for live dashboard updates. For backend-only work, use Python 3.12 and `backend/requirements.txt`. Configure service addresses reachable from that environment, then use Alembic to verify the database schema before reviewing authenticated API behavior.

Run frontend type checking with `npx tsc --noEmit --incremental false` from `frontend/`. The root `make test` target references a frontend `npm test` script that is absent from the current manifest. Use component-level checks until that target is updated.

## Troubleshooting and operating boundaries

| Symptom | Check |
| --- | --- |
| Browser shows a certificate error | Confirm the certificate and key match, the certificate covers the hostname, and the certificate is trusted on the local machine. |
| API responds but the dashboard is empty | Apply migrations, check the database connection, run the demo seed, and clear current UI filters. The health response confirms the process is up. |
| Seeder cannot upload fixture artifacts | Inspect MinIO health and the configured credentials and buckets. Backend startup attempts to create missing buckets. |
| Login works but the live panel stays disconnected | Check same-origin routing for `/ws/` and Nginx’s WebSocket upgrade. Seeded records appear in history without generating live endpoint traffic. |
| Scan stream stalls behind a proxy | Preserve SSE streaming and disable response buffering for the scan stream path, as the included Nginx configuration does. |
| A history badge differs from current agent activity | A stored status and a live connection are separate signals. Use last-seen time and the current connection state when interpreting status. |

The repository contains privileged remote endpoint administration capabilities. Restrict the platform to authorized environments and trusted operators. Keep production exposure behind network access controls and enforce authentication on streaming connections before using real evidence. The current dashboard WebSocket handler accepts a connection without validating the supplied token. Treat live findings and artifacts as sensitive, and keep `.env`, private TLS keys, and exported evidence outside shared source trees.

The in-process connection registry, scheduler, and scan queues impose limits on a multi-replica deployment. Review shared connection and event routing before scaling the backend. The environment template also lists Slack and SMTP settings. Verify that an end-to-end notification delivery path exists before relying on those settings for alerting.

No license file is present in this project copy.
