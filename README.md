# Presight Frontend Exercise

Build a small full-stack user directory application. The goal is to evaluate how you design a searchable, filterable, paginated UI backed by persisted data and clear API boundaries.

The application should include:

- A React client.
- A Node.js API server.
- A SQLite database used as the source of truth for user data.
- Docker configuration for running the application locally.

## Scenario

Users need to browse a large directory of people, search by name, and narrow results by nationality and hobbies. The filter sidebar should help users discover useful filters based on the result set they are currently viewing.

## Requirements

### Data Model

Seed a SQLite database with enough records to make pagination, infinite scroll, search, and filter counts meaningful.

Each user should have:

- `avatar`
- `first_name`
- `last_name`
- `age`
- `nationality`
- `hobbies`, from 0 to 10 hobbies per user

Choose a data model that supports the required behavior.

SQLite must be the persisted source of user data.

### API

Expose an API that supports:

- Paginated user results.
- Text filtering from user input across `first_name` and `last_name`.
- Filtering by one or more nationalities.
- Filtering by one or more hobbies.
- Sorting by `first_name`, `last_name`, `age`, and `nationality`.
- Pagination metadata so the client can determine whether more results are available.
- Top 20 hobbies for the active text filter and filter state, including `{ value, count }`.
- Top 20 nationalities for the active text filter and filter state, including `{ value, count }`.

The top 20 values and counts must reflect the currently applied text filter and selected filters, not the global dataset.

Filter semantics:

- Multiple selected hobbies should match users who have all selected hobbies.
- Multiple selected nationalities should match users from any selected nationality.
- Text, hobby, and nationality filters should apply together.

Sorting semantics:

- Sorted results must be deterministic. Use `id` as a final tie-breaker when values are equal.
- Pagination must respect the active sort without duplicate or missing users.

### Client

Build a React interface that includes:

- A text filter input for `first_name` and `last_name`.
- A virtualized, infinitely scrolling list of user cards.
- A sidebar containing the top 20 hobbies and top 20 nationalities for the current result set, including counts.
- Controls for applying and removing hobby and nationality filters.
- Controls for choosing sort field and sort direction.
- Loading, empty, and error states.
- A responsive layout that remains usable on desktop and mobile.

User cards should follow this structure:

```text
|----------------------------------|
| avatar      first_name+last_name |
|             nationality      age |
|                                  |
|             (2 hobbies) (+n)     |
|----------------------------------|
```

Show up to 2 hobbies on the card. If the user has more hobbies, display the remaining count as `+n`.

Use a virtual scroll implementation for the list.

When the text filter or selected filters change, the client must refresh both:

- The paginated user list.
- The top 20 hobbies and nationalities in the sidebar.

The text filter value, selected hobbies, selected nationalities, sort field, and sort direction must be reflected in the URL query string. Reloading or sharing the URL should restore the same view state.

## Implementation Notes

- Keep the database setup easy to run locally.
- Include seed logic or a documented command that creates the SQLite database.
- Include a `Dockerfile` and `docker-compose.yml` that can run the application locally.

## Evaluation Focus

We will pay particular attention to:

- Correct data persistence and API behavior.
- Correct filtering, sorting, pagination, and top 20 counts.
- Smooth infinite scrolling with virtualization.
- URL-synced state.
- Clear loading, empty, and error states.
- Easy local and Docker-based setup.

## Deliverables

Please provide:

- Source code for the React client and Node.js server.
- A `Dockerfile` and `docker-compose.yml`.
- Instructions for setup, database seeding, and running locally.
- Instructions for running with Docker Compose.

## Prerequisites

- Node.js 22 LTS. The Docker image pins Node.js 22.18.0.
- Corepack (included with Node.js) and Yarn 1.22.22, as declared by the root `packageManager` field.
- Docker Engine with Docker Compose v2 for the container workflow.

Enable the declared Yarn version and install exactly from the lockfile:

```bash
corepack enable
corepack yarn install --frozen-lockfile
```

Do not use npm to install this workspace. `better-sqlite3` contains a native module, so reinstall dependencies after changing Node.js versions.

## Local development

Start the API on `http://localhost:3000` and the Vite client on `http://localhost:5173`:

```bash
corepack yarn dev
```

The server migrates its SQLite database and seeds it only when the `users` table is empty before it listens. By default the database is `server/data/presight.sqlite`.

Readiness is available at `GET http://localhost:3000/api/health`. A healthy response confirms that the process is running and SQLite is reachable without exposing database paths, versions, or configuration.

Database commands can also be run explicitly:

```bash
corepack yarn db:migrate
corepack yarn db:seed
corepack yarn db:reset
```

`db:seed` is safe for a non-empty users table: it skips seeding. **Warning:** `db:reset` deletes the domain data and rebuilds it from the deterministic seed; do not run it against a database you need to preserve.

## Checks and builds

```bash
corepack yarn test
corepack yarn lint
corepack yarn typecheck
corepack yarn build
corepack yarn format:check
```

The browser tests start isolated in-memory API and Vite processes. Install Chromium once, then run the functional and accessibility suites:

```bash
corepack yarn playwright install chromium
corepack yarn test:e2e
corepack yarn playwright test e2e/directory.a11y.spec.ts
```

## Local production mode

Build both workspaces, then start the single Node.js process. It serves both `/api/*` and the built SPA from `http://localhost:3000`:

```bash
corepack yarn build
NODE_ENV=production corepack yarn start
```

A browser refresh on an extensionless client route returns `client/dist/index.html`. Missing asset paths return 404, and unknown `/api/*` paths remain JSON 404 responses.

## Docker Compose

Build and start the one-service production deployment:

```bash
docker compose up --build -d
docker compose logs -f app
```

Open `http://localhost:3000`; the directory API is under `http://localhost:3000/api/users`, and readiness is under `http://localhost:3000/api/health`. The container runs as the unprivileged `node` user. SQLite is stored at `/data/presight.sqlite` in the named `presight-data` volume, so ordinary stops and restarts preserve the same records:

```bash
docker compose restart app
docker compose down
```

`docker compose down` preserves the named volume. **Data deletion warning:** `docker compose down --volumes` permanently removes the Compose volume and its SQLite database; the next start creates and seeds a fresh database.

## Configuration

| Variable   | Default                                                                   | Purpose                                                          |
| ---------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `PORT`     | `3000`                                                                    | Node HTTP listening port.                                        |
| `DB_PATH`  | `server/data/presight.sqlite` locally; `/data/presight.sqlite` in Compose | SQLite file path. Use `:memory:` only for disposable runs/tests. |
| `NODE_ENV` | unset locally; `production` in Compose                                    | Declares the production runtime environment.                     |

If port 3000 is occupied locally, choose another server port, for example `PORT=3100 corepack yarn start`. When changing the Compose host port, edit only the left side of `3000:3000` unless the container `PORT` is changed too.

## Local/Docker API parity

With two instances running from the same deterministic seed, compare default, search, nationality-OR, hobby-AND, sorting, pagination, and zero-result queries without requiring `jq`:

```bash
corepack yarn verify:parity -- http://127.0.0.1:3100 http://127.0.0.1:3000
```

Alternatively set `PARITY_BASE_A` and `PARITY_BASE_B`. The command compares ordered user IDs, pagination, and facets, prints the failing query name and both snapshots on a mismatch, and exits non-zero.

## Troubleshooting

- `EADDRINUSE`: stop the process using the selected port or configure another `PORT`/Compose host port.
- `better_sqlite3.node` or `NODE_MODULE_VERSION` errors: use Node.js 22 and rerun `corepack yarn install --frozen-lockfile` so the native dependency matches the runtime ABI.
- SQLite `readonly`/`SQLITE_CANTOPEN`: ensure the parent directory of `DB_PATH` exists and is writable. Compose creates `/data` with ownership for the `node` user.
- A blank or stale production UI: rerun `corepack yarn build` before `corepack yarn start`; development uses the separate Vite URL.
- Container startup failures: inspect `docker compose ps` and `docker compose logs app`. Compose retries failed startup at most three times, rather than hiding a persistent migration or filesystem error.
