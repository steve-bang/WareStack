import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { acknowledgeNotice, closeRecall, createRecall, receiveRecalled, recallProgress } from "@/domain/commands/recalls";
import { deliverIssue, packIssue } from "@/domain/commands/sales";
import { DomainError } from "@/domain/errors";
import { findLotGroups, traceLot } from "@/domain/trace";
import type { Db, Issue, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-12-02T01:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const fails = (fn: () => unknown, re?: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); if (re) expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };

/** Giao một phiếu xuất có hàng, trả về phiếu và lô đã giao. */
function shipOne(db: Db): { issue: Issue; productId: string; lotNo: string } {
  const issue = db.issues.find((i) => i.status === "picking" && i.lines.every((l) => l.short === 0 && l.allocations.length > 0))!;
  packIssue(as(db, "u_nam", "warehouse_staff"), issue.id);
  deliverIssue(as(db, "u_nam", "warehouse_staff"), issue.id);
  const lot = db.lots.find((l) => l.id === issue.lines[0]!.allocations[0]!.lotId)!;
  return { issue, productId: lot.productId, lotNo: lot.lotNo };
}

describe("truy xuất lô", () => {
  it("biết lô đã giao cho khách nào, bao nhiêu", () => {
    const db = buildSeed(NOW);
    const { issue, productId, lotNo } = shipOne(db);
    const t = traceLot(db, productId, lotNo)!;
    const row = t.customers.find((c) => c.customerId === issue.customerId)!;
    const expected = issue.lines.flatMap((l) => l.allocations).filter((a) => t.lots.some((x) => x.id === a.lotId)).reduce((s, a) => s + a.qty, 0);
    expect(row.shipped).toBe(expected);
    expect(row.holding).toBe(expected);
    expect(t.totalShipped).toBeGreaterThanOrEqual(expected);
  });
  it("tìm theo số lô, SKU, tên; lô không có thì rỗng", () => {
    const db = buildSeed(NOW);
    const lot = db.lots[0]!;
    expect(findLotGroups(db, lot.lotNo).some((g) => g.lotNo === lot.lotNo)).toBe(true);
    expect(findLotGroups(db, "KHONG-CO-LO-NAY-999")).toEqual([]);
    expect(traceLot(db, lot.productId, "KHONG-CO")).toBeNull();
  });
});

describe("thu hồi lô", () => {
  it("mở đợt thì tạm giữ lô và lập danh sách khách", () => {
    const db = buildSeed(NOW);
    const { issue, productId, lotNo } = shipOne(db);
    const r = createRecall(as(db, "u_khoa", "warehouse_manager"), { productId, lotNo, reason: "Nhà cung cấp báo lỗi" });
    expect(r.no).toMatch(/^THH-/);
    expect(db.lots.filter((l) => l.productId === productId && l.lotNo === lotNo).every((l) => l.qualityHold)).toBe(true);
    expect(r.notices.map((n) => n.customerId)).toContain(issue.customerId);
    expect(db.audit.some((a) => a.action === "recall.create" && a.ref === r.no)).toBe(true);
  });
  it("cần quyền, lý do, và không mở hai đợt cho một lô", () => {
    const db = buildSeed(NOW);
    const { productId, lotNo } = shipOne(db);
    fails(() => createRecall(as(db, "u_nam", "warehouse_staff"), { productId, lotNo, reason: "x" }), /quyền/);
    fails(() => createRecall(as(db, "u_khoa", "warehouse_manager"), { productId, lotNo, reason: "  " }), /lý do/);
    createRecall(as(db, "u_khoa", "warehouse_manager"), { productId, lotNo, reason: "Lỗi" });
    fails(() => createRecall(as(db, "u_khoa", "warehouse_manager"), { productId, lotNo, reason: "Lỗi" }), /chưa đóng/);
  });
  it("lô thu hồi không đóng gói hoặc giao được cho đơn khác", () => {
    const db = buildSeed(NOW);
    const open = db.issues.find((i) => i.status === "picking" && i.lines.every((l) => l.short === 0 && l.allocations.length > 0))!;
    const lot = db.lots.find((l) => l.id === open.lines[0]!.allocations[0]!.lotId)!;
    createRecall(as(db, "u_khoa", "warehouse_manager"), { productId: lot.productId, lotNo: lot.lotNo, reason: "Lỗi" });
    fails(() => packIssue(as(db, "u_nam", "warehouse_staff"), open.id), /tạm giữ|thu hồi/);
  });
  it("nhận lại hàng vào khu biệt trữ, tồn cân với bút toán, không nhận quá", () => {
    const db = buildSeed(NOW);
    const { issue, productId, lotNo } = shipOne(db);
    const ctx = as(db, "u_khoa", "warehouse_manager");
    const r = createRecall(ctx, { productId, lotNo, reason: "Lỗi" });
    const n = r.notices.find((x) => x.customerId === issue.customerId)!;
    const before = db.lots.filter((l) => l.productId === productId && l.lotNo === lotNo).reduce((s, l) => s + l.onHand, 0);
    receiveRecalled(ctx, r.id, issue.customerId, 1);
    const q = db.lots.find((l) => l.productId === productId && l.lotNo === lotNo && l.locationCode === "BIET-TRU")!;
    expect(q.qualityHold).toBe(true);
    expect(q.onHand).toBe(1);
    expect(db.movements.filter((m) => m.lotId === q.id).reduce((s, m) => s + m.qty, 0)).toBe(q.onHand);
    expect(db.lots.filter((l) => l.productId === productId && l.lotNo === lotNo).reduce((s, l) => s + l.onHand, 0)).toBe(before + 1);
    expect(n.returned).toBe(1);
    expect(n.acknowledgedAt).not.toBeNull();
    fails(() => receiveRecalled(ctx, r.id, issue.customerId, n.delivered), /chỉ còn/);
    expect(recallProgress(r).returned).toBe(1);
  });
  it("chỉ đóng được khi mọi khách đã xác nhận và có kết quả xử lý", () => {
    const db = buildSeed(NOW);
    const { issue, productId, lotNo } = shipOne(db);
    const ctx = as(db, "u_khoa", "warehouse_manager");
    const r = createRecall(ctx, { productId, lotNo, reason: "Lỗi" });
    fails(() => closeRecall(ctx, r.id, "Xong"), /chưa xác nhận/);
    acknowledgeNotice(ctx, r.id, issue.customerId, "Đã gọi 08:00");
    for (const n of r.notices) if (!n.acknowledgedAt) acknowledgeNotice(ctx, r.id, n.customerId, "");
    fails(() => closeRecall(ctx, r.id, " "), /kết quả/);
    closeRecall(ctx, r.id, "Đã trả nhà cung cấp");
    expect(r.status).toBe("closed");
    fails(() => acknowledgeNotice(ctx, r.id, issue.customerId, ""), /đã đóng/);
  });
});
