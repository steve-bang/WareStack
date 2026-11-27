import { describe, expect, it } from "vitest";
import { reportMonths, stockLedger } from "@/domain/reports";
import { vnMonthOf, vnToday } from "@/domain/rules";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");

describe("báo cáo nhập xuất tồn", () => {
  it("tồn cuối kỳ của tháng hiện tại bằng tồn thực tế, tồn đầu kỳ + nhập - xuất = tồn cuối", () => {
    const db = buildSeed(NOW);
    const month = vnToday(NOW).slice(0, 7);
    const rows = stockLedger(db, month);
    for (const r of rows) {
      expect(r.opening + r.inQty - r.outQty).toBe(r.closing);
      const onHand = db.lots.filter((l) => l.productId === r.productId).reduce((s, l) => s + l.onHand, 0);
      expect(r.closing).toBe(onHand);
    }
  });
  it("lọc theo kho chỉ cộng biến động của lô thuộc kho đó; danh sách tháng kết thúc ở tháng hiện tại", () => {
    const db = buildSeed(NOW);
    const month = vnToday(NOW).slice(0, 7);
    const wh = db.warehouses[0]!.id;
    for (const r of stockLedger(db, month, wh)) {
      const onHand = db.lots.filter((l) => l.productId === r.productId && l.warehouseId === wh).reduce((s, l) => s + l.onHand, 0);
      expect(r.closing).toBe(onHand);
    }
    expect(reportMonths(db, month)[0]).toBe(month);
  });
});

import { agingReport, productivityReport } from "@/domain/reports";

describe("tuổi tồn và năng suất", () => {
  it("tuổi tồn cộng đúng tổng tồn; năng suất đếm đúng số bút toán trong tháng", () => {
    const db = buildSeed(NOW);
    const aging = agingReport(db, vnToday(NOW));
    expect(aging.reduce((s, r) => s + r.total, 0)).toBe(db.lots.reduce((s, l) => s + l.onHand, 0));
    for (const r of aging) expect(r.qty.d30 + r.qty.d60 + r.qty.d90 + r.qty.d90p).toBe(r.total);
    const month = vnToday(NOW).slice(0, 7);
    const prod = productivityReport(db, month);
    expect(prod.reduce((s, r) => s + r.total, 0)).toBe(db.movements.filter((m) => vnMonthOf(m.at) === month).length);
    for (const r of prod) expect(r.receipt + r.issue + r.adjust + r.other).toBe(r.total);
  });
});
