import { describe, expect, it } from "vitest";
import { rateLimit } from "@/server/security/rate-limit";

describe("rateLimit", () => {
  it("chặn khi vượt ngưỡng và mở lại sau cửa sổ thời gian", () => {
    const k = "t" + Math.random();
    for (let i = 0; i < 3; i++) expect(rateLimit(k, 3, 1000, 0)).toBe(true);
    expect(rateLimit(k, 3, 1000, 10)).toBe(false);
    expect(rateLimit(k, 3, 1000, 2000)).toBe(true);
  });
});
