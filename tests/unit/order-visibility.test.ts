import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/orders/[id]/status/route";
import { requireAuth } from "@/dal/auth.dal";

const id = "fe38ec8c-d4ec-4f16-8a71-f450f74daaa3";

vi.mock("@/dal/auth.dal", () => ({ requireAuth: vi.fn() }));
vi.mock("@/repositories/order.repository", () => ({
  OrderRepository: {
    findByIdWithDetails: async () => ({
      userId: "owner",
      status: "FAILED",
      errorMessage: "Order diagnostic",
      mailboxes: [{ status: "FAILED", errorMessage: "Mailbox diagnostic" }],
      auditLogs: [
        {
          toStatus: "PENDING",
          actorId: "owner",
          actorType: "user",
          actorEmail: "owner@example.org",
          actorName: "Owner",
          reason: "Order created",
        },
        {
          toStatus: "FAILED",
          actorId: null,
          actorType: "worker",
          actorEmail: null,
          actorName: null,
          reason: "Worker diagnostic",
        },
        {
          toStatus: "PENDING",
          actorId: "admin-1",
          actorType: "user",
          actorEmail: "admin@internal.example",
          actorName: "Internal Admin",
          reason: "Admin initiated retry",
        },
      ],
    }),
  },
}));

async function status(role: "customer" | "admin", userId: string) {
  vi.mocked(requireAuth).mockResolvedValueOnce({
    session: { id: "session", token: "token", expiresAt: new Date() },
    user: { id: userId, role, name: "Test", email: "test@example.org" },
  });
  return GET(new Request("http://localhost/api/orders/" + id + "/status"), {
    params: Promise.resolve({ id }),
  });
}

describe("order status visibility", () => {
  it("returns failure statuses without diagnostics or admin identity to the owner and sets no-store headers", async () => {
    const response = await status("customer", "owner");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect(response.headers.get("vary")).toBe("Cookie");

    const { data } = await response.json();
    expect(data).toMatchObject({
      status: "FAILED",
      errorMessage: null,
      mailboxes: [{ status: "FAILED", errorMessage: null }],
      auditLogs: [
        {
          toStatus: "PENDING",
          actorId: "owner",
          actorEmail: "owner@example.org",
          actorName: "Owner",
          reason: null,
        },
        {
          toStatus: "FAILED",
          actorType: "worker",
          reason: null,
        },
        {
          toStatus: "PENDING",
          actorId: null,
          actorEmail: null,
          actorName: "Administrator",
          reason: null,
        },
      ],
    });
  });

  it("retains full diagnostics and admin actor details for admins", async () => {
    const response = await status("admin", "admin");
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({
      errorMessage: "Order diagnostic",
      mailboxes: [{ errorMessage: "Mailbox diagnostic" }],
      auditLogs: [
        { actorEmail: "owner@example.org", reason: "Order created" },
        { reason: "Worker diagnostic" },
        {
          actorId: "admin-1",
          actorEmail: "admin@internal.example",
          actorName: "Internal Admin",
          reason: "Admin initiated retry",
        },
      ],
    });
  });

  it("denies other customers access with no-store headers", async () => {
    const response = await status("customer", "other");
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect(response.headers.get("vary")).toBe("Cookie");
  });
});
