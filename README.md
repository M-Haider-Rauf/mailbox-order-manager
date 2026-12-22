# Mailbox Order Manager

> **Demo Video:** _[https://youtu.be/YvSrndyRE0g]_

An internal full-stack application for ordering, provisioning, and managing pre-warmed **Google Workspace** and **Microsoft 365** mailboxes. Built with Next.js (App Router, strict TypeScript), PostgreSQL, Drizzle ORM, Better Auth, Zod, Tailwind CSS, and Vitest.

For a breakdown of the architectural boundaries and design patterns (State Machine, Provider Strategy/Factory, DAL + Repository/Service Layer, `FOR UPDATE SKIP LOCKED` Worker, and Idempotency Keys), see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Prerequisites

- **Node.js 20+** (tested on Node 24) and `npm`
- **Docker** (with Docker Compose v2) for PostgreSQL 16 — _or_ a local PostgreSQL 16+ instance listening on port `5432`

---

## Quick Start (Clean Clone Setup)

Follow these steps to run the project from scratch in under 10 minutes:

### 1. Clone and configure environment variables

```bash
git clone <repository-url>
cd mailbox-order-manager
cp .env.example .env
```

> **Tip:** For non-local environments, replace `BETTER_AUTH_SECRET` in `.env` with a strong 32+ byte random secret (e.g., `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

### 2. Start PostgreSQL

Using Docker Compose (recommended):

```bash
docker compose up -d
```

_(If port `5432` is already in use on your host, either set `POSTGRES_PORT=5433` in your environment and update `DATABASE_URL` in `.env`, or create the `mailbox_order_manager` database in your local PostgreSQL instance matching `DATABASE_URL`.)_

### 3. Install dependencies

```bash
npm install
```

### 4. Apply database migrations and seed initial accounts

```bash
npm run db:migrate
npm run db:seed
```

`npm run db:seed` is idempotent and can be re-run safely without duplicating users.

---

## Running the Application

Open **two terminals** in the project root:

### Terminal 1 — Next.js Web App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Terminal 2 — Background Provisioning Worker

```bash
npm run worker
```

The worker polls PostgreSQL every `WORKER_POLL_INTERVAL_MS` (default `2000ms`), claims `PENDING` orders atomically via `FOR UPDATE SKIP LOCKED`, provisions mailboxes in batches of 5 via the configured Google/Microsoft provider, updates each mailbox row live, and records every status transition in `order_audit_logs`.

> **Concurrency check:** You can run `npm run worker` in two or more terminals simultaneously—each pending order is guaranteed to be claimed and processed **exactly once**. Press `Ctrl+C` (`SIGINT`) or send `SIGTERM` to finish in-flight work and exit cleanly.

---

## Seeded Login Credentials

| Role | Email | Password | Landing Route |
| --- | --- | --- | --- |
| **Admin** | `admin@example.com` | `Admin123!` | `/admin/orders` |
| **Customer 1** | `customer1@example.com` | `Customer123!` | `/orders` |
| **Customer 2** | `customer2@example.com` | `Customer123!` | `/orders` |

Admins can create additional customer or admin accounts, reset any user's password, and disable or re-enable accounts from `/admin/users`. All signed-in users can change their own password from `/account`.

---

## Testing & Verification Commands

Run the Vitest unit and PostgreSQL integration test suite:

```bash
npm test
```

- `tests/unit/order-state-machine.test.ts` — validates all allowed and rejected order status transitions and role rules.
- `tests/integration/order-creation.test.ts` — runs against PostgreSQL to verify order persistence, initial audit logging, sequential & concurrent idempotency, cross-user key conflicts, and Zod validation failures (cleaning up all test data automatically).

Additional quality checks:

```bash
npx tsc --noEmit   # Strict TypeScript check
npm run lint       # ESLint
npm run build      # Production Next.js build
```

---

## Useful npm Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run worker` | Start the background mailbox provisioning worker |
| `npm run db:generate` | Generate Drizzle SQL migrations from `src/db/schema.ts` |
| `npm run db:migrate` | Apply pending Drizzle migrations to PostgreSQL |
| `npm run db:seed` | Idempotently seed Admin and Customer accounts |
| `npm test` | Run Vitest unit and integration tests |
| `npm run lint` | Run ESLint across the codebase |
| `npm run build` | Create an optimized production Next.js build |

---

## Known Limitations

- **Mocked providers:** `GoogleMockProvider` and `MicrosoftMockProvider` simulate 2–4 seconds of latency and a ~20% random per-mailbox failure rate instead of calling live Google Workspace Admin SDK or Microsoft Graph APIs.
- **Polling worker & client refresh:** The background worker polls PostgreSQL on an interval (`WORKER_POLL_INTERVAL_MS`) rather than using PostgreSQL `LISTEN/NOTIFY` or a push broker, and `/orders/[id]` refreshes every 3 seconds while `PENDING` or `PROVISIONING` rather than streaming updates over WebSockets/SSE.
- **No stuck-job lease reaper:** If a worker process is hard-killed (`SIGKILL`) mid-provisioning, an order left in `PROVISIONING` will require manual recovery (adding a heartbeat/lease timeout column would enable automatic reclamation).
- **Email flows omitted:** Email verification and password reset emails are disabled for this internal tool; seeded users are marked `emailVerified: true`.
- **Single-tenant role model:** Users have a flat `customer` or `admin` role without multi-organization workspaces or granular RBAC scopes.
