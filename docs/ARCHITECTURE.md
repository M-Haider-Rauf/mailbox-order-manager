# Architecture & Design Patterns

Mailbox Order Manager is a full-stack internal tool for ordering, provisioning, and monitoring pre-warmed Google Workspace and Microsoft 365 mailboxes. The codebase is organized around strict architectural boundaries so domain rules, database queries, authentication, and background processing remain independently testable and easy to evolve.

## System Overview

```mermaid
flowchart TD
    subgraph UI["Frontend (Next.js App Router)"]
        SC["Server Components\n(/orders, /orders/[id], /admin/orders)"]
        CC["Client Components\n(/login, /orders/new, Filters, Retry, Poller)"]
    end

    subgraph Entrypoints["Thin Entrypoints (Zero Business Logic / Zero Drizzle)"]
        Actions["Server Actions\nsrc/actions/order.actions.ts"]
        DAL["Data Access Layer\nsrc/dal/auth.dal.ts & order.dal.ts"]
        AuthAPI["Better Auth Handler\n/api/auth/[...all]"]
        StatusAPI["Status Polling Route\n/api/orders/[id]/status"]
    end

    subgraph Core["Business & Domain Logic"]
        Service["Service Layer\nsrc/services/order.service.ts"]
        Domain["Pure Domain Layer\nsrc/domain/ (State Machine, Zod Schemas, Types)"]
        Providers["Provider Strategy & Factory\nsrc/providers/"]
    end

    subgraph Worker["Background Worker Process"]
        WorkerCLI["Polling Daemon\nsrc/worker/index.ts"]
        Processor["Order Processor\nsrc/worker/processor.ts"]
    end

    subgraph Data["Persistence Layer (Sole Drizzle Owner)"]
        OrderRepo["OrderRepository\nsrc/repositories/order.repository.ts"]
        WorkerRepo["WorkerRepository\nsrc/repositories/worker.repository.ts"]
        PG[("PostgreSQL\norders, mailboxes, order_audit_logs, auth tables")]
    end

    SC --> DAL
    StatusAPI --> DAL
    CC --> Actions
    CC --> AuthAPI
    Actions --> Service
    DAL --> OrderRepo
    Service --> Domain
    Service --> OrderRepo
    WorkerCLI --> WorkerRepo
    WorkerCLI --> Processor
    Processor --> Domain
    Processor --> Providers
    Processor --> WorkerRepo
    Processor --> OrderRepo
    OrderRepo --> PG
    WorkerRepo --> PG
    AuthAPI --> PG
```

---

## Core Design Patterns

### 1. Explicit Order State Machine

- **Where it lives:** `src/domain/order-state-machine.ts` (with domain types in `src/domain/types.ts` and `InvalidStateTransitionError` in `src/lib/errors.ts`).
- **How it works:** All legal order lifecycle transitions are declared in a single readonly transition table (`ORDER_STATE_TRANSITIONS`) enforced through `canTransition(from, to, actorRole?)` and `assertValidTransition(from, to, actorRole?)`:

```mermaid
stateDiagram-v2
    [*] --> PENDING : Order created
    PENDING --> PROVISIONING : Worker claims order
    PROVISIONING --> ACTIVE : All mailboxes provisioned
    PROVISIONING --> FAILED : One or more mailboxes fail
    FAILED --> PENDING : Admin retry only
    ACTIVE --> [*]
```

- **Why it was chosen:**
  - Centralizes every valid transition and role gate (`FAILED → PENDING` requires `actorRole === "admin"`; `ACTIVE` is terminal) in one pure TypeScript module with zero framework or ORM dependencies.
  - Shared identically by `OrderService.retryOrder`, `WorkerRepository.claimNextPendingOrder`, `processOrder`, and unit tests (`tests/unit/order-state-machine.test.ts`).
  - Produces typed `InvalidStateTransitionError` (`409 Conflict`) responses automatically across Server Actions and API routes.
- **Alternative rejected:** *Ad-hoc `if/else` status checks scattered across services and worker functions.* Checking `if (order.status !== "FAILED")` in one place and `if (order.status === "PENDING")` in another causes transition rules and role restrictions to drift over time and makes it easy to accidentally introduce illegal transitions (such as `ACTIVE → PENDING` or `PENDING → ACTIVE`).

---

### 2. Strategy Pattern + Factory (Mailbox Providers)

- **Where it lives:**
  - `src/providers/mailbox-provider.interface.ts` (`MailboxProvider` contract)
  - `src/providers/google-mock.provider.ts` (`GoogleMockProvider`)
  - `src/providers/microsoft-mock.provider.ts` (`MicrosoftMockProvider`)
  - `src/providers/provider.factory.ts` (`getMailboxProvider`)
- **Why it was chosen:**
  - Decouples the worker processor (`src/worker/processor.ts`) from provider-specific APIs, latency profiles, ID formats (`gws_*` vs. `m365_*`), and error handling.
  - Replacing mock providers with real Google Workspace Admin SDK or Microsoft Graph API clients—or adding a third provider—requires implementing `MailboxProvider` and registering it in `provider.factory.ts` without touching worker orchestration code.
  - Allows deterministic mock providers to be injected directly into `processOrder(order, providerOverride)` for testing.
- **Alternative rejected:** *`switch (order.provider)` branching inside `src/worker/processor.ts`.* Mixing provider-specific HTTP calls, auth tokens, retry semantics, and response parsing into the worker loop violates the Open/Closed Principle and bloats the processor with provider SDK dependencies.

---

### 3. Data Access Layer (DAL) + Repository & Service Layer

- **Where it lives:**
  - **Reads (DAL):** `src/dal/auth.dal.ts`, `src/dal/order.dal.ts`
  - **Mutations (Server Actions):** `src/actions/order.actions.ts`
  - **Business Logic (Services):** `src/services/order.service.ts`
  - **Persistence (Repositories):** `src/repositories/order.repository.ts`, `src/repositories/worker.repository.ts`
- **Why it was chosen:**
  - **Centralized authorization & ownership checks:** Every Server Component read flows through the DAL (`getCustomerOrders`, `getAdminOrders`, `getOrderDetail`), which always calls `requireAuth()` / `requireAdmin()` and enforces row-level ownership (`session.user.role !== "admin" && order.userId !== session.user.id`). It is impossible for a page to forget an auth or ownership check.
  - **Single Drizzle boundary:** All raw SQL, joins, transactions, and optimistic `WHERE id = $1 AND status = $2` updates live strictly inside `src/repositories/`. React components, Server Actions, DAL modules, and Route Handlers contain zero Drizzle imports.
  - **Testability:** Because `OrderService` and `OrderRepository` have zero Next.js imports, Vitest integration tests (`tests/integration/order-creation.test.ts`) exercise real business logic and PostgreSQL transactions directly without mocking Next.js internals.
- **Alternative rejected:** *Querying Drizzle directly inside React Server Components, Server Actions, and Route Handlers.* Direct DB queries in UI/route files scatter authorization logic, duplicate join/pagination queries, tightly couple business rules to Next.js request lifecycles, and make automated integration testing brittle.

---

### 4. PostgreSQL Queue + Concurrency-Safe Worker (`FOR UPDATE SKIP LOCKED`)

- **Where it lives:**
  - Atomic claiming & mailbox persistence: `src/repositories/worker.repository.ts`
  - Batch-concurrent processor: `src/worker/processor.ts`
  - Polling daemon & graceful shutdown: `src/worker/index.ts`
- **How it works:** Each worker polls PostgreSQL inside a single transaction using:

  ```sql
  SELECT * FROM orders
  WHERE status = 'PENDING'
  ORDER BY created_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1
  ```

  In the same transaction, the claimed row is updated to `PROVISIONING` and an audit log row (`PENDING → PROVISIONING`, `actorType: 'worker'`) is inserted before committing. Two or more concurrent worker processes (`npm run worker` in separate terminals) never block each other and can never claim the same order twice. Once claimed, non-`ACTIVE` mailboxes are provisioned in batches of 5 so partial retries skip already-active mailboxes and only re-run failed/pending ones.
- **Why it was chosen:**
  - Zero extra infrastructure—PostgreSQL is already required for relational data, so job state and domain state live in the same ACID transactional boundary (no dual-write drift between a DB row and an external queue message).
  - Row-level locking with `SKIP LOCKED` provides horizontal worker scalability out of the box.
- **Alternative rejected:** *Redis + BullMQ (or RabbitMQ/SQS).* Introducing a separate broker adds operational overhead, local setup complexity, and dual-write consistency hazards (e.g., order committed to Postgres while Redis enqueue fails, requiring an outbox pattern anyway) that are unnecessary for internal mailbox-order throughput.

---

### 5. Idempotency Key Pattern

- **Where it lives:**
  - Client key generation: `src/components/orders/create-order-form.tsx` (UUID generated once on mount via `crypto.randomUUID()`)
  - Validation: `src/domain/schemas.ts` (`createOrderSchema.idempotencyKey`)
  - Enforcement: `src/services/order.service.ts` (`OrderService.createOrder`) + PostgreSQL `UNIQUE` constraint on `orders.idempotency_key` (`src/db/schema.ts`)
- **How it works:**
  1. Before inserting, `OrderService.createOrder` checks `OrderRepository.findByIdempotencyKey(key, userId)`. If a matching order exists for that user, it returns the existing order immediately without creating a duplicate row or audit entry.
  2. If two identical requests race concurrently past the pre-check, PostgreSQL enforces the `UNIQUE` constraint (`23505`). The service catches `23505`, re-queries `findByIdempotencyKey(key, userId)`, and returns the winning order if owned by the same user—or throws `409 Conflict` if a different user collided on the key.
- **Why it was chosen:**
  - Guarantees at-most-once order creation across flaky networks, browser retries, double-submits, and concurrent duplicate requests—verified by both sequential and concurrent (`Promise.all`) integration tests in `tests/integration/order-creation.test.ts`.
- **Alternative rejected:** *Client-side button disabling / debouncing only.* Disabling the submit button prevents accidental double-clicks in a single tab, but provides zero protection against network timeouts with automatic retries, page reloads, mobile reconnects, or direct Server Action replays.

---

## Error Handling & Layer Contracts

- **Unified Error Hierarchy (`src/lib/errors.ts`):** All expected domain and auth failures throw typed `AppError` subclasses (`ValidationError 400`, `UnauthorizedError 401`, `ForbiddenError 403`, `NotFoundError 404`, `ConflictError 409`, `InvalidStateTransitionError 409`).
- **Server Actions (`ActionResult<T>`):** Every mutation returns `{ ok: true; data: T } | { ok: false; error: { code, message, details? } }` via `actionOk` / `handleActionError` (which also flattens Zod v4 errors and preserves Next.js control-flow redirects).
- **Route Handlers:** `handleApiError` maps `AppError` and `ZodError` to consistent JSON HTTP error responses using standard Web `Response.json`.

## Audit Trail & Data Integrity

- Every status change (`null → PENDING`, `PENDING → PROVISIONING`, `PROVISIONING → ACTIVE | FAILED`, `FAILED → PENDING`) is written to `order_audit_logs` inside the **same database transaction** as the corresponding `orders` write.
- Database constraints (`CHECK (mailbox_count >= 1 AND mailbox_count <= 50)`, PostgreSQL enums, `UNIQUE(idempotency_key)`, foreign keys with `ON DELETE CASCADE` on child `mailboxes`/`order_audit_logs`) backstop application-level Zod validation.
