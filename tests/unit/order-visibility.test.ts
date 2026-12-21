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
      auditLogs: [{ toStatus: "FAILED", reason: "Worker diagnostic" }],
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
  it("returns failure statuses without diagnostics to the owner", async () => {
    const response = await status("customer", "owner");
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data).toMatchObject({
      status: "FAILED",
      errorMessage: null,
      mailboxes: [{ status: "FAILED", errorMessage: null }],
      auditLogs: [{ toStatus: "FAILED", reason: null }],
    });
  });

  it("retains the full diagnostics for admins", async () => {
    const response = await status("admin", "admin");
    expect((await response.json()).data).toMatchObject({
      errorMessage: "Order diagnostic",
      mailboxes: [{ errorMessage: "Mailbox diagnostic" }],
      auditLogs: [{ reason: "Worker diagnostic" }],
    });
  });

  it("denies other customers access", async () => {
    expect((await status("customer", "other")).status).toBe(403);
  });
});
