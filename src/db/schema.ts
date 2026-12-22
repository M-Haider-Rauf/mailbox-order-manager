import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const userRoleEnum = pgEnum("user_role", ["customer", "admin"]);

export const providerEnum = pgEnum("provider", ["google", "microsoft"]);

export const orderStatusEnum = pgEnum("order_status", [
  "PENDING",
  "PROVISIONING",
  "ACTIVE",
  "FAILED",
]);

export const mailboxStatusEnum = pgEnum("mailbox_status", [
  "PENDING",
  "ACTIVE",
  "FAILED",
]);

export const actorTypeEnum = pgEnum("actor_type", ["user", "worker"]);

export const securityAuditActionEnum = pgEnum("security_audit_action", [
  "auth.sign_in",
  "auth.sign_in_blocked_disabled",
  "auth.session_revoked",
  "user.created",
  "user.password_changed",
  "user.password_reset_by_admin",
  "user.disabled",
  "user.enabled",
]);

// ---------------------------------------------------------------------------
// Better Auth Tables
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  role: userRoleEnum("role").default("customer").notNull(),
  disabled: boolean("disabled").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// ---------------------------------------------------------------------------
// Domain Tables
// ---------------------------------------------------------------------------

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    domain: text("domain").notNull(),
    provider: providerEnum("provider").notNull(),
    mailboxCount: integer("mailbox_count").notNull(),
    status: orderStatusEnum("status").default("PENDING").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("orders_status_provider_idx").on(table.status, table.provider),
    index("orders_user_id_idx").on(table.userId),
    check(
      "orders_mailbox_count_check",
      sql`${table.mailboxCount} >= 1 AND ${table.mailboxCount} <= 50`,
    ),
  ],
);

export const mailboxes = pgTable(
  "mailboxes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    emailAddress: text("email_address").notNull(),
    status: mailboxStatusEnum("status").default("PENDING").notNull(),
    externalId: text("external_id"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("mailboxes_order_id_idx").on(table.orderId)],
);

export const orderAuditLogs = pgTable(
  "order_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: orderStatusEnum("from_status"),
    toStatus: orderStatusEnum("to_status").notNull(),
    actorId: text("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    actorType: actorTypeEnum("actor_type").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("order_audit_logs_order_id_idx").on(table.orderId)],
);

// ---------------------------------------------------------------------------
// Security & Rate Limiting Tables
// ---------------------------------------------------------------------------

export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    windowStartMs: bigint("window_start_ms", { mode: "number" }).notNull(),
    expiresAtMs: bigint("expires_at_ms", { mode: "number" }).notNull(),
  },
  (table) => [index("rate_limit_expires_at_idx").on(table.expiresAtMs)],
);

export const securityAuditLogs = pgTable(
  "security_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    action: securityAuditActionEnum("action").notNull(),
    actorId: text("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    targetUserId: text("target_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("security_audit_logs_action_created_idx").on(
      table.action,
      table.createdAt,
    ),
    index("security_audit_logs_actor_id_idx").on(table.actorId),
    index("security_audit_logs_target_user_id_idx").on(table.targetUserId),
  ],
);

// ---------------------------------------------------------------------------
// Drizzle Relations
// ---------------------------------------------------------------------------

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  orders: many(orders),
  auditLogs: many(orderAuditLogs),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(user, {
    fields: [orders.userId],
    references: [user.id],
  }),
  mailboxes: many(mailboxes),
  auditLogs: many(orderAuditLogs),
}));

export const mailboxesRelations = relations(mailboxes, ({ one }) => ({
  order: one(orders, {
    fields: [mailboxes.orderId],
    references: [orders.id],
  }),
}));

export const orderAuditLogsRelations = relations(orderAuditLogs, ({ one }) => ({
  order: one(orders, {
    fields: [orderAuditLogs.orderId],
    references: [orders.id],
  }),
  actor: one(user, {
    fields: [orderAuditLogs.actorId],
    references: [user.id],
  }),
}));

export const securityAuditLogsRelations = relations(
  securityAuditLogs,
  ({ one }) => ({
    actor: one(user, {
      fields: [securityAuditLogs.actorId],
      references: [user.id],
    }),
    targetUser: one(user, {
      fields: [securityAuditLogs.targetUserId],
      references: [user.id],
    }),
  }),
);

// ---------------------------------------------------------------------------
// Inferred Types
// ---------------------------------------------------------------------------

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type Provider = (typeof providerEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type MailboxStatus = (typeof mailboxStatusEnum.enumValues)[number];
export type ActorType = (typeof actorTypeEnum.enumValues)[number];
export type SecurityAuditAction =
  (typeof securityAuditActionEnum.enumValues)[number];
