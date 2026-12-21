import { z } from "zod";
import { ORDER_STATUSES, PROVIDERS } from "./types";

/**
 * Matches a valid lowercase FQDN (at least two labels, LDH rules, 2-63 char alphabetic TLD).
 */
export const DOMAIN_REGEX =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const emptyStringToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address")),
  password: z.string().min(1, "Password is required"),
});

export const createOrderSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .min(4, "Domain is too short")
    .max(253, "Domain must be at most 253 characters")
    .regex(
      DOMAIN_REGEX,
      "Please enter a valid domain name (e.g., acme.com)",
    ),
  provider: z.enum(PROVIDERS, {
    error: "Provider must be either google or microsoft",
  }),
  mailboxCount: z.coerce
    .number()
    .int("Mailbox count must be a whole number")
    .min(1, "Mailbox count must be at least 1")
    .max(50, "Mailbox count cannot exceed 50"),
  idempotencyKey: z.uuid("Idempotency key must be a valid UUID"),
});

export const listOrdersQuerySchema = z.object({
  status: z.preprocess(
    emptyStringToUndefined,
    z.enum(ORDER_STATUSES).optional(),
  ),
  provider: z.preprocess(
    emptyStringToUndefined,
    z.enum(PROVIDERS).optional(),
  ),
  page: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  limit: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(50).default(10),
  ),
});

export const orderIdSchema = z.uuid("Order ID must be a valid UUID");

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
