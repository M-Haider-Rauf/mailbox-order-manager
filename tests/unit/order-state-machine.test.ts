import { describe, expect, it } from "vitest";
import {
  assertValidTransition,
  canTransition,
  getAllowedNextStatuses,
} from "@/domain/order-state-machine";
import { InvalidStateTransitionError } from "@/lib/errors";

describe("order state machine", () => {
  describe("valid transitions", () => {
    it("allows PENDING -> PROVISIONING", () => {
      expect(canTransition("PENDING", "PROVISIONING")).toBe(true);
      expect(canTransition("PENDING", "PROVISIONING", "worker")).toBe(true);
      expect(() =>
        assertValidTransition("PENDING", "PROVISIONING", "worker"),
      ).not.toThrow();
    });

    it("allows PROVISIONING -> ACTIVE", () => {
      expect(canTransition("PROVISIONING", "ACTIVE")).toBe(true);
      expect(canTransition("PROVISIONING", "ACTIVE", "worker")).toBe(true);
      expect(() =>
        assertValidTransition("PROVISIONING", "ACTIVE", "worker"),
      ).not.toThrow();
    });

    it("allows PROVISIONING -> FAILED", () => {
      expect(canTransition("PROVISIONING", "FAILED")).toBe(true);
      expect(canTransition("PROVISIONING", "FAILED", "worker")).toBe(true);
      expect(() =>
        assertValidTransition("PROVISIONING", "FAILED", "worker"),
      ).not.toThrow();
    });

    it("allows FAILED -> PENDING when actor is admin", () => {
      expect(canTransition("FAILED", "PENDING", "admin")).toBe(true);
      expect(() =>
        assertValidTransition("FAILED", "PENDING", "admin"),
      ).not.toThrow();
    });
  });

  describe("invalid transitions", () => {
    it("rejects ACTIVE -> PENDING even for admin (ACTIVE is terminal)", () => {
      expect(canTransition("ACTIVE", "PENDING", "admin")).toBe(false);
      expect(() =>
        assertValidTransition("ACTIVE", "PENDING", "admin"),
      ).toThrow(InvalidStateTransitionError);
    });

    it("rejects PENDING -> ACTIVE (skipping PROVISIONING)", () => {
      expect(canTransition("PENDING", "ACTIVE")).toBe(false);
      expect(() => assertValidTransition("PENDING", "ACTIVE")).toThrow(
        InvalidStateTransitionError,
      );
    });

    it("rejects FAILED -> ACTIVE directly", () => {
      expect(canTransition("FAILED", "ACTIVE", "admin")).toBe(false);
      expect(() => assertValidTransition("FAILED", "ACTIVE", "admin")).toThrow(
        InvalidStateTransitionError,
      );
    });

    it("rejects FAILED -> PENDING for customer, worker, or omitted role", () => {
      expect(canTransition("FAILED", "PENDING", "customer")).toBe(false);
      expect(canTransition("FAILED", "PENDING", "worker")).toBe(false);
      expect(canTransition("FAILED", "PENDING")).toBe(false);

      for (const role of ["customer", "worker", undefined] as const) {
        let caught: unknown;
        try {
          assertValidTransition("FAILED", "PENDING", role);
        } catch (err) {
          caught = err;
        }
        expect(caught).toBeInstanceOf(InvalidStateTransitionError);
        expect((caught as InvalidStateTransitionError).statusCode).toBe(409);
        expect((caught as InvalidStateTransitionError).code).toBe(
          "INVALID_STATE_TRANSITION",
        );
      }
    });

    it("rejects self-transitions for all statuses", () => {
      expect(canTransition("PENDING", "PENDING", "admin")).toBe(false);
      expect(canTransition("PROVISIONING", "PROVISIONING", "worker")).toBe(
        false,
      );
      expect(canTransition("ACTIVE", "ACTIVE", "admin")).toBe(false);
      expect(canTransition("FAILED", "FAILED", "admin")).toBe(false);
    });
  });

  describe("getAllowedNextStatuses", () => {
    it("returns expected next statuses by role", () => {
      expect(getAllowedNextStatuses("PENDING", "worker")).toEqual([
        "PROVISIONING",
      ]);
      expect(getAllowedNextStatuses("PROVISIONING", "worker")).toEqual([
        "ACTIVE",
        "FAILED",
      ]);
      expect(getAllowedNextStatuses("ACTIVE", "admin")).toEqual([]);
      expect(getAllowedNextStatuses("FAILED", "admin")).toEqual(["PENDING"]);
      expect(getAllowedNextStatuses("FAILED", "customer")).toEqual([]);
    });
  });
});
