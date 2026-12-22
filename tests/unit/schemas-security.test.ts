import { describe, expect, it } from "vitest";
import {
  changeOwnPasswordSchema,
  listOrdersQuerySchema,
  listUsersQuerySchema,
  loginSchema,
  passwordSchema,
} from "@/domain/schemas";

describe("security schema bounds", () => {
  it("caps pagination page parameter to prevent integer overflow DoS", () => {
    expect(listOrdersQuerySchema.safeParse({ page: "10000" }).success).toBe(
      true,
    );
    expect(listOrdersQuerySchema.safeParse({ page: "10001" }).success).toBe(
      false,
    );
    expect(
      listOrdersQuerySchema.safeParse({ page: "999999999999999" }).success,
    ).toBe(false);

    expect(listUsersQuerySchema.safeParse({ page: "10000" }).success).toBe(
      true,
    );
    expect(listUsersQuerySchema.safeParse({ page: "10001" }).success).toBe(
      false,
    );
  });

  it("caps login and currentPassword lengths to prevent scrypt CPU/memory amplification", () => {
    const oversized = "a".repeat(129);
    expect(
      loginSchema.safeParse({
        email: "user@example.com",
        password: oversized,
      }).success,
    ).toBe(false);

    expect(
      changeOwnPasswordSchema.safeParse({
        currentPassword: oversized,
        newPassword: "ValidPassword123!",
        confirmPassword: "ValidPassword123!",
      }).success,
    ).toBe(false);
  });

  it("rejects whitespace-only passwords", () => {
    expect(passwordSchema.safeParse("        ").success).toBe(false);
    expect(passwordSchema.safeParse("\t\n   \t  ").success).toBe(false);
    expect(passwordSchema.safeParse("correct horse battery").success).toBe(
      true,
    );
  });
});
