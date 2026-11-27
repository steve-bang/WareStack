import { describe, expect, it } from "vitest";
import { leadSchema } from "@/domain/lead";

describe("lead", () => {
  const ok = { business: "Công ty An Phát", email: "Hanh@AnPhat.vn", phone: "0901 234 567" };
  it("chuẩn hóa email và đặt mặc định số kho", () => {
    const r = leadSchema.parse(ok);
    expect(r.email).toBe("hanh@anphat.vn");
    expect(r.warehouses).toBe("1 kho");
  });
  it("từ chối số điện thoại và email sai", () => {
    expect(leadSchema.safeParse({ ...ok, phone: "123" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...ok, email: "abc" }).success).toBe(false);
  });
});
