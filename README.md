# CogHealth EHR (combined)

Monorepo for the CogHealth EHR demo: `demos-coghealth-ehr-api` (Spring Boot API), `demos-coghealth-ehr-web` (React/Vite frontend) and `demos-coghealth-ehr-data` (infrastructure reference). Local runs use the Docker services in `demos-coghealth-ehr-api/docker-compose.yml`.

## Prerequisites

- Docker, running, with the Compose v2 plugin (`docker compose version` works)
- Node.js 20.19+ or 22.12+ (required by Vite 7)
- Maven and JDK 11 to 21 (JDK 8 cannot build the Java 11 API, and JDK 25 fails to compile with the project's Lombok version; `start.sh` uses JDK 11, and the manual steps below were checked with JDK 21)
- `lsof` (used by `start.sh` and `stop.sh` to find processes on ports)

`start.sh` and `stop.sh` are written for macOS with Homebrew on Apple Silicon:

- They call the standalone `docker-compose` command. Docker Desktop provides it; a Linux install with only the Compose plugin (`docker compose`) does not, and the scripts stop with `docker-compose: command not found`.
- `start.sh` runs the API with `JAVA_HOME=/opt/homebrew/opt/openjdk@11` and `/opt/homebrew/bin/mvn` (`brew install openjdk@11 maven`). If those paths don't exist, the API never starts, but the script still prints "Started services"; check `/tmp/coghealth-api.log`.

On other systems, use the [manual steps](#run-locally-without-startsh-linux-or-other-systems) below.

## Reset repo

This discards all local changes and untracked files, then reinstalls the frontend dependencies:

`git fetch origin && git switch main && git reset --hard origin/main && git clean -fdx && (cd demos-coghealth-ehr-web && npm i)`

On a fresh clone, run `(cd demos-coghealth-ehr-web && npm i)` instead.

## Run locally (macOS with Homebrew)

Ensure Docker is running. Then run:

`bash ./start.sh`

`start.sh` first force-kills any process listening on ports 3000, 8080, 5433, 6380 and 5673 and removes any Docker container publishing them. It then starts Postgres, Redis and RabbitMQ, the API and the frontend in the background.

- Frontend: http://localhost:3000/
- API health: http://localhost:8080/api/actuator/health (`{"status":"UP"}` when ready)
- Logs: `/tmp/coghealth-web.log` and `/tmp/coghealth-api.log`

To stop:

`bash ./stop.sh`

## Run locally without start.sh (Linux or other systems)

From the repo root, in three steps:

1. Start Postgres (host port 5433), Redis (6380) and RabbitMQ (5673, management UI 15673). These ports and 8080 (API) must be free, and no `coghealth-*` containers from the `demos-coghealth-ehr-data` Compose file may exist (both files use the same container names; remove just those three with `docker compose -f demos-coghealth-ehr-data/docker-compose.yml rm -sf postgres redis rabbitmq`):

   ```bash
   docker compose -f demos-coghealth-ehr-api/docker-compose.yml up -d postgres redis rabbitmq
   ```

   Wait until Postgres accepts connections before starting the API:

   ```bash
   until docker exec coghealth-postgres pg_isready -h 127.0.0.1 -U coghealth -d coghealth; do sleep 1; done
   ```

2. Start the API (Flyway creates the schema and demo data on first start). Run it in its own terminal:

   ```bash
   DB_URL=jdbc:postgresql://localhost:5433/coghealth \
   DB_USERNAME=coghealth \
   DB_PASSWORD=coghealth_dev_2024 \
   SPRING_REDIS_PORT=6380 \
   SPRING_RABBITMQ_PORT=5673 \
   mvn -f demos-coghealth-ehr-api/pom.xml spring-boot:run
   ```

   These are the same values `start.sh` sets. They override any `DB_URL`, `DB_USERNAME` or `DB_PASSWORD` already in your shell, which the API would otherwise use. Leave `SPRING_PROFILES_ACTIVE` unset: the `dev` profile ignores these values and connects to a shared Neon database (`NEON_DB_*`). Wait until http://localhost:8080/api/actuator/health returns `{"status":"UP"}`.

3. Start the frontend in another terminal (install dependencies first if you haven't):

   ```bash
   cd demos-coghealth-ehr-web
   npm install
   npm run dev -- --host 0.0.0.0 --port 3000
   ```

   Open http://localhost:3000/. If port 3000 is already in use, Vite picks the next free port; open the URL it prints instead.

To stop, press Ctrl+C in the API and frontend terminals, then run:

```bash
docker compose -f demos-coghealth-ehr-api/docker-compose.yml down
```

`down` stops and removes every service from that Compose file, including any started separately (for example by `demos-coghealth-ehr-api/start-infrastructure.sh`).
