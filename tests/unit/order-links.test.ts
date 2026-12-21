import { describe, expect, it } from "vitest";
import { orderContext, orderReturnHref, parseFilters } from "@/lib/order-links";

describe("order navigation", () => {
  it("retains the source list and filters through detail and create pages", () => {
    const filters = parseFilters({
      q: "  example.com ",
      status: "ACTIVE",
      provider: "google",
      page: "3",
    });
    for (const admin of [true, false]) {
      const raw = Object.fromEntries(
        new URLSearchParams(orderContext(admin, filters)),
      );
      const back = orderReturnHref(raw, true);
      expect(back.href).toBe(
        (admin ? "/admin/orders" : "/orders") +
          "?q=example.com&status=ACTIVE&provider=google&page=3",
      );
      expect(back.context).toBe(orderContext(admin, filters));
    }
  });
  it("keeps customers on their list even if the URL requests all orders", () => {
    expect(orderReturnHref({ from: "all", page: "0" }, false).href).toBe(
      "/orders",
    );
  });
});
