# Gym for All Judge

Gym for All Judge is a web-based judging system for GYM for Life competitions.
The system will allow judges to submit independent scores, the Competition
Secretary to monitor progress, and an Administrator to manage competitions,
teams, accounts, and approved score corrections.

Approved product and security requirements are documented in the `docs`
directory:

- [Product Requirements Document](docs/PRD_EN.md)
- [Requirements Traceability Matrix](docs/Requirements_Traceability_Matrix_EN.md)
- [Security and Anti-Collusion Requirements](docs/Security_and_Anti-Collusion_Requirements_EN.md)

## Requirements

### Software

- Node.js 20 or newer
- pnpm 10 or newer
- Docker Desktop or Docker Engine with Compose
- PostgreSQL 16, when not using Docker Compose

### Core System Requirements

- Support independent scoring by up to eight judges.
- Keep judging data and submissions centrally available.
- Enforce judge, Competition Secretary, and Administrator permissions on the server.
- Prevent judges from viewing other judges' scores or totals.
- Lock successful final judge submissions.
- Provide administrator-only score corrections with a complete audit history.
- Preserve competition data and results with a database backup and recovery plan.
- Support desktop and common mobile devices.
- Use responsive, Persian-language user interfaces.

## Tech Stack

| Area                   | Technology                   |
| ---------------------- | ---------------------------- |
| Frontend               | React, Vite, TypeScript      |
| Backend                | NestJS, TypeScript           |
| Database               | PostgreSQL                   |
| Persistence            | Prisma                       |
| Monorepo               | pnpm workspaces, Turborepo   |
| Styling                | CSS                          |
| Local infrastructure   | Docker Compose               |
| Reverse proxy skeleton | Nginx                        |
| Code quality           | TypeScript, ESLint, Prettier |

The repository is a modular monolith. Frontend code depends only on shared
contracts and UI packages, while database access is handled through backend
persistence abstractions.

## Project Structure

```text
apps/
  web/       React + Vite frontend
  api/       NestJS backend
packages/
  contracts/ Shared API and data contracts
  domain/    Future domain boundaries and rules
  database/  Prisma and backend persistence infrastructure
  ui/        Shared reusable React components
  config/    Shared TypeScript and ESLint configuration
docs/        Approved product and security documentation
```

## How to Run

### 1. Install dependencies

```powershell
corepack enable
corepack prepare pnpm@10.27.0 --activate
pnpm install
```

If pnpm is already installed globally, you can run `pnpm install` directly.

### 2. Configure the environment

Copy the example environment files:

```powershell
Copy-Item .env.example .env
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
Copy-Item packages/database/.env.example packages/database/.env
```

The default local runtime database URL is:

```text
postgresql://gym_app_runtime:gym_runtime_change_me@localhost:5432/gym_for_all?schema=public
```

Schema migrations use the separate `gym_app_migration` role:

```text
postgresql://gym_app_migration:gym_migration_change_me@localhost:5432/gym_for_all?schema=public
```

The password values in repository examples are local placeholders only. Set
real, environment-specific secrets through the deployment secret manager and
never commit credentials.

### 3. Start PostgreSQL

```powershell
docker compose up -d postgres
docker compose ps postgres
```

### 4. Generate the Prisma client

```powershell
pnpm db:generate
```

### 5. Start the application

```powershell
pnpm dev
```

Default development addresses:

- Web: http://localhost:5173
- API: http://localhost:3000
- API health: http://localhost:3000/health

If port 3000 is already in use, set `PORT=3001` in `apps/api/.env`.

## Workspace Commands

| Command                         | Purpose                                       |
| ------------------------------- | --------------------------------------------- |
| `pnpm dev`                      | Start web and API development servers         |
| `pnpm build`                    | Build all workspace packages and applications |
| `pnpm typecheck`                | Run workspace TypeScript checks               |
| `pnpm lint`                     | Run workspace lint checks                     |
| `pnpm test`                     | Run workspace tests                           |
| `pnpm format`                   | Format supported repository files             |
| `pnpm format:check`             | Check repository formatting                   |
| `pnpm db:generate`              | Generate the Prisma client                    |
| `pnpm db:migrate`               | Create and apply local Prisma migrations      |
| `pnpm db:deploy`                | Apply migrations in a deployed environment    |
| `docker compose up -d postgres` | Start local PostgreSQL                        |
| `docker compose down`           | Stop local PostgreSQL                         |

## Development Phases

### Phase 1: Monorepo Foundation

Create the workspace, React/Vite frontend, NestJS backend, shared package
boundaries, Prisma setup, PostgreSQL local development, and health endpoint.

Status: complete.

### Phase 2: Domain and Persistence

Add approved domain entities and Prisma models, migrations, repository
abstractions, validation, and server-side persistence workflows.

### Phase 3: Authentication and Authorization

Implement individual accounts, server-enforced sessions, role permissions,
judge isolation, and one-active-session policy.

### Phase 4: Competition and Judging Workflow

Implement competitions, teams, official performance order, judging forms,
drafts, final submissions, locking, and the Secretary panel.

### Phase 5: Corrections and Reporting

Implement administrator-only corrections, audit history, progress visibility,
final results, and XLSX export.

### Phase 6: Security and Operations

Complete anti-collusion controls, backup and recovery procedures,
production deployment configuration, monitoring, and acceptance testing.
