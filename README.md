# Phoenix CA

Phoenix CA is an agent-based compromise assessment platform for incident response. Analysts can review endpoint presence, local assessment history, and findings from YARA-X and Hayabusa. The release includes a repeatable synthetic dataset for evaluating the dashboard before connecting an endpoint.

The endpoint selects its scanner, approved rules, evidence paths, and optional recurrence from a local configuration file. It reports status and findings over an outbound connection. Administrators enroll and revoke individual agents in the platform. Analysts use the dashboard to investigate findings and export results.

## Architecture

```mermaid
flowchart LR
    browser["Analyst browser"] -->|"HTTPS"| proxy["Nginx"]
    proxy --> ui["Next.js dashboard"]
    proxy --> api["FastAPI"]
    settings["Endpoint configuration"] --> local["YARA-X or Hayabusa"]
    local --> agent["Rust reporting agent"]
    agent -->|"Authenticated WSS telemetry"| proxy
    api --> db[("PostgreSQL")]
    api --> catalog[("MinIO rule catalog")]
    api -->|"Authenticated live detections"| browser
```

```mermaid
sequenceDiagram
    participant O as Endpoint operator
    participant A as Agent
    participant S as Platform
    participant D as Dashboard

    O->>A: Provide local assessment configuration
    A->>S: Connect with enrolled agent credential
    A->>S: Report presence and assessment start
    A->>A: Run configured detection tools on local evidence
    A->>S: Report findings and assessment status
    S-->>D: Deliver results to authenticated viewers
```

```mermaid
erDiagram
    AGENT ||--o{ SCAN : reports
    AGENT ||--o{ DETECTION : reports
    SCAN ||--o{ DETECTION : contains
    AGENT ||--o{ AGENT_RULE : linked_to
    YARA_RULE ||--o{ AGENT_RULE : cataloged_through
    AGENT ||--o{ AGENT_HAYABUSA : linked_to
    HAYABUSA_PACKAGE ||--o{ AGENT_HAYABUSA : cataloged_through
```

| Workspace | Use |
| --- | --- |
| **Dashboard** | Check agent presence, detection trends and severity, and the live findings feed. |
| **Agents** | Review hostname, operating system, category, status, and last-seen time. Administrators can issue an enrollment credential. |
| **Scans** | Filter assessment history by endpoint and status. Review duration and detection counts. |
| **Rules & Packages** | Maintain the platform’s rule and package catalog. Endpoint rule selection comes from the endpoint’s local configuration. |
| **Detections** | Group findings by hostname or scan, filter by severity or engine, and export results. |

## Run the local demo

Start from a clean project copy with Docker, Docker Compose, OpenSSL, and a browser. The Compose configuration binds HTTPS and the HTTP redirect to loopback. PostgreSQL and MinIO use the internal Compose network.

Create a local `.env` from [`.env.example`](.env.example). Replace the example values for `POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD`, and `SECRET_KEY` with separate random values. Use URL-safe values for the PostgreSQL password because Compose puts it in the database URL. Running `openssl rand -hex 32` separately for each value is sufficient for the demo.

Generate the HTTPS certificate once, unless a trusted development certificate and its key already exist in `infra/nginx/certs/`.

```bash
bash infra/nginx/gen-certs.sh
docker compose up -d --build
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.seed
```

When the seed creates the demo administrator, it prints a randomly generated password once. Open `https://localhost/` after trusting the local development certificate for that name. The agents, scan history, rules, and detections in the demo are synthetic. Check the aggregate views and exports before enrolling any real endpoint.

```bash
curl -fsS --cacert infra/nginx/certs/server.crt https://localhost/api/health
docker compose ps
docker compose logs --tail=100 backend nginx
```

The health endpoint verifies the API process is responding. Use `docker compose down` to stop the demo containers. The named volumes keep PostgreSQL and object storage data.

## Enroll and assess an authorized endpoint

1. Sign in as an administrator and choose **Agents**, then **Enroll agent**. Save the agent ID and enrollment token to the endpoint’s protected local configuration. The platform stores the token digest.
2. Copy [`agent/agent.example.toml`](agent/agent.example.toml) to a protected `agent.toml` on the endpoint. Set the enrolled ID, token, and the trusted platform’s `wss://` origin. A TLS certificate trusted by the endpoint operating system is required for remote connections.
3. Install the detection tools from trusted distributions and configure absolute paths for the executables, approved rules, and approved evidence. YARA-X uses `yr` with NDJSON output. Hayabusa 4 uses its DFIR timeline command and accepts a local EVTX file or a directory of exported logs. Each profile is optional. [YARA-X CLI documentation](https://virustotal.github.io/yara-x/docs/cli/commands/), [Hayabusa DFIR timeline reference](https://github.com/Yamato-Security/hayabusa/blob/main/website/docs/commands/dfir-timeline.md)
4. Build and start the agent in the foreground from the `agent/` directory using Rust 1.91 or newer. Run it under a dedicated account with read access to the approved evidence.

   ```bash
   cargo build --locked --release
   cargo run --locked --release -- /path/to/protected/agent.toml
   ```

With an assessment profile, the agent reports an assessment after connecting. Setting `interval_minutes` repeats it locally, with a minimum interval of one minute after completion. A reconnect can start a fresh assessment. Without profiles, the agent reports presence and heartbeats. Stop the foreground process locally to cancel a running assessment.

## Detections and data

A finding is an indicator to review with the original evidence. YARA-X records the matching rule and artifact path. Hayabusa preserves the event timestamp when available and reports fields such as the rule, computer, channel, and event ID. Detection context can contain sensitive evidence. Restrict access to the dashboard and handle exports under your incident response procedures.

PostgreSQL stores user and enrollment records, scan status, and finding metadata. MinIO stores the rule and package catalog. Back up the PostgreSQL and MinIO volumes together when you rely on catalog contents. Live WebSocket connections are held in one backend process. The provided Compose deployment uses one backend service instance.

## API and verification

Application routes use `/api/v1`. REST requests use bearer access tokens. The dashboard authenticates before it receives live results. Agent connections use an individual enrollment token and an enrolled ID.

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Process health and version. |
| `GET /api/docs` | Interactive API reference. |
| `GET /api/v1/agents` | Agent inventory. |
| `POST /api/v1/agents` | Administrator enrollment. Returns an agent ID and a new token. |
| `POST /api/v1/agents/{id}/revoke` | Administrator revocation. Existing scan history remains available. |
| `GET /api/v1/scans` | Filterable assessment history. |
| `GET /api/v1/detections` | Filterable findings. Grouped and export routes are in the API reference. |

Run `npm run build` in `frontend/` to build the dashboard. Run `cargo test --locked` in `agent/` to check the agent configuration boundary. In the Compose backend, run `alembic upgrade head` before seeding or enrolling agents.

## Project layout

| Path | Contents |
| --- | --- |
| [`agent/`](agent/) | Rust reporter, local scanner adapters, and sample configuration. |
| [`backend/`](backend/) | FastAPI application, authentication, telemetry, models, migrations, and demo seed. |
| [`frontend/`](frontend/) | Next.js analyst dashboard, UI components, and frontend lockfile. |
| [`infra/nginx/`](infra/nginx/) | TLS and reverse-proxy configuration. |
| [`docker-compose.yml`](docker-compose.yml) | Loopback-only local container stack. |

No license file is present in this release copy.
