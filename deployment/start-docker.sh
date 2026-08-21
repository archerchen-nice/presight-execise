#!/usr/bin/env bash

set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="${SCRIPT_DIR}/docker-compose.yml"
PROJECT_NAME="presight-exercise"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required but was not found." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker is installed, but the daemon is not available." >&2
  exit 1
fi

docker compose \
  --project-name "${PROJECT_NAME}" \
  --file "${COMPOSE_FILE}" \
  up --build --detach --wait --wait-timeout 180

echo "Presight is running at http://localhost:3000"
echo "Health check: http://localhost:3000/api/health"
echo "Logs: docker compose --project-name ${PROJECT_NAME} --file ${COMPOSE_FILE} logs -f app"
