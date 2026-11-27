import { describe, expect, it } from "vitest";
import { addDays, allocateFefo, daysUntil, expiryInfo, formatDocNo, poNeedsApproval, receivedIntoStock } from "@/domain/rules";
import type { Lot } from "@/domain/types";

const lot = (o: Partial<Lot>): Lot => ({
  id: "l", productId: "p", lotNo: "L1", warehouseId: "w", locationCode: "A1", expiry: null,
  onHand: 100, reserved: 0, qualityHold: false, receivedAt: "2026-01-01T00:00:00Z", ...o,
});

describe("expiryInfo", () => {
  it("phân loại theo số ngày còn lại", () => {
    expect(expiryInfo(null, "2026-11-27").tone).toBe("none");
    expect(expiryInfo("2026-11-20", "2026-11-27")).toMatchObject({ tone: "expired", label: "Hết hạn 7 ngày" });
    expect(expiryInfo("2026-12-10", "2026-11-27")).toMatchObject({ tone: "danger", label: "Còn 13 ngày" });
    expect(expiryInfo("2027-01-10", "2026-11-27")).toMatchObject({ tone: "warn" });
    expect(expiryInfo("2027-06-01", "2026-11-27").tone).toBe("ok");
  });
  it("tính ngày qua mốc chuyển năm", () => {
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("allocateFefo", () => {
  const today = "2026-11-27";
  it("lấy lô hết hạn sớm nhất trước", () => {
    const lots = [lot({ id: "b", expiry: "2027-06-01", onHand: 50 }), lot({ id: "a", expiry: "2027-01-01", onHand: 30 })];
    const r = allocateFefo(lots, 60, today);
    expect(r.allocations).toEqual([{ lotId: "a", qty: 30 }, { lotId: "b", qty: 30 }]);
    expect(r.short).toBe(0);
  });
  it("bỏ qua lô hết hạn, tạm giữ, và báo thiếu", () => {
    const lots = [
      lot({ id: "x", expiry: "2026-10-01", onHand: 500 }),
      lot({ id: "h", expiry: "2027-02-01", onHand: 500, qualityHold: true }),
      lot({ id: "ok", expiry: "2027-03-01", onHand: 40, reserved: 10 }),
    ];
    const r = allocateFefo(lots, 50, today);
    expect(r.allocations).toEqual([{ lotId: "ok", qty: 30 }]);
    expect(r.short).toBe(20);
  });
  it("lô không hạn dùng xếp cuối", () => {
    const r = allocateFefo([lot({ id: "n", onHand: 10 }), lot({ id: "d", expiry: "2027-05-01", onHand: 10 })], 15, today);
    expect(r.allocations.map((a) => a.lotId)).toEqual(["d", "n"]);
  });
  it("không sửa dữ liệu đầu vào", () => {
    const lots = [lot({ id: "a", expiry: "2027-01-01" })];
    allocateFefo(lots, 10, today);
    expect(lots[0]!.reserved).toBe(0);
  });
});

describe("duyệt và đánh số", () => {
  const policy = { poThreshold: 50_000_000, poApprovalEnabled: true, receiptApprovalEnabled: true, expiryWarnDays: 60 };
  it("đơn mua vượt ngưỡng cần duyệt", () => {
    expect(poNeedsApproval(50_000_000, policy)).toBe(false);
    expect(poNeedsApproval(50_000_001, policy)).toBe(true);
    expect(poNeedsApproval(90_000_000, { ...policy, poApprovalEnabled: false })).toBe(false);
  });
  it("nhận vào kho = giao − từ chối, không âm", () => {
    expect(receivedIntoStock({ delivered: 20, rejected: 2 })).toBe(18);
    expect(receivedIntoStock({ delivered: 1, rejected: 5 })).toBe(0);
  });
  it("định dạng số chứng từ", () => {
    expect(formatDocNo("PNK", 2026, 412)).toBe("PNK-2026-0412");
  });
});
