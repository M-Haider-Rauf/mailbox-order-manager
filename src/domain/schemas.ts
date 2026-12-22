import { z } from "zod";
import { ORDER_STATUSES, PROVIDERS, USER_ROLES } from "./types";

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
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must be at most 128 characters"),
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
  q: z.preprocess(emptyStringToUndefined, z.string().trim().max(253).optional()),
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
    z.coerce.number().int().min(1).max(10_000).default(1),
  ),
  limit: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(50).default(10),
  ),
});

export const listUsersQuerySchema = z.object({
  q: z.preprocess(emptyStringToUndefined, z.string().trim().max(253).optional()),
  role: z.preprocess(
    emptyStringToUndefined,
    z.enum(USER_ROLES).optional(),
  ),
  status: z.preprocess(
    emptyStringToUndefined,
    z.enum(["active", "disabled"]).optional(),
  ),
  page: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(10_000).default(1),
  ),
  limit: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(50).default(20),
  ),
});

export const orderIdSchema = z.uuid("Order ID must be a valid UUID");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((value) => value.trim().length > 0, "Password cannot be blank");

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address")),
  password: passwordSchema,
  role: z
    .enum(USER_ROLES, {
      error: "Role must be either customer or admin",
    })
    .default("customer"),
});

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Current password is required")
      .max(128, "Password must be at most 128 characters"),
    newPassword: passwordSchema,
    confirmPassword: z
      .string()
      .min(1, "Please confirm your new password")
      .max(128, "Password must be at most 128 characters"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from your current password",
  });

export const adminSetUserPasswordSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required"),
  newPassword: passwordSchema,
  revokeSessions: z.boolean().default(true),
});

export const setUserDisabledSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required"),
  disabled: z.boolean(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordSchema>;
export type AdminSetUserPasswordInput = z.infer<
  typeof adminSetUserPasswordSchema
>;
export type SetUserDisabledInput = z.infer<typeof setUserDisabledSchema>;
