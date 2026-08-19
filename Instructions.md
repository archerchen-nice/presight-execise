# Application Instructions

## Project Structure

- React client: `client/`
- Node.js server: `server/`
- Dockerfile: `deployment/Dockerfile`
- Docker Compose: `deployment/docker-compose.yaml`

## Run Locally

Requires Node.js 22 and Corepack.

```bash
corepack yarn install --frozen-lockfile
corepack yarn db:migrate
corepack yarn db:seed
corepack yarn dev
```

Open <http://localhost:5173>. Press `Ctrl+C` to stop the client and server.

## Run with Docker Compose

Requires Docker with Docker Compose v2.

```bash
./deployment/start.sh
```

Open <http://localhost:3000> after the application starts.

The SQLite database is created automatically and seeded with 240 users when it is empty.

## Stop Docker Compose

```bash
./deployment/stop.sh
```

This stops the application and preserves the SQLite data.

## Clean Docker Resources

```bash
./deployment/clear.sh
```

This removes the application containers and images while preserving the SQLite data.
