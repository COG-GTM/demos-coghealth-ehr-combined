To reset repo:
`git fetch origin && git switch main && git reset --hard origin/main && git clean -fdx && (cd demos-coghealth-ehr-web && npm i)`

To run locally:
Ensure docker is running. Then run:
`bash ./start.sh`

To stop locally:
`bash ./stop.sh`

`stop.sh` needs `lsof` and the standalone `docker-compose` command (Docker Desktop on macOS provides both). A clean Ubuntu 24.04 machine has neither:

- Without `lsof`, the script prints "No frontend process found" and "No backend process found" but leaves the frontend (port 3000) and API (port 8080) running.
- It then stops with `docker-compose: command not found`, leaving the Postgres, Redis and RabbitMQ containers running. Ubuntu 24.04's `docker-compose` apt package (1.29.2) does not work either: it fails with `No module named 'distutils'`.

On Linux with the Docker Compose plugin (`docker compose`), stop everything from the repo root with:

```bash
sudo apt-get install -y lsof   # once
lsof -tiTCP:3000 -sTCP:LISTEN | xargs -r kill
lsof -tiTCP:8080 -sTCP:LISTEN | xargs -r kill
docker compose -f demos-coghealth-ehr-api/docker-compose.yml down
```

`down` removes the containers and their network but keeps the data volumes.
