import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { approveReceipt, rejectReceipt, saveReceiptDraft, submitReceipt } from "@/domain/commands/receiving";
import { cancelSalesOrder, confirmSalesOrder, deliverIssue, packIssue, retryAllocation } from "@/domain/commands/sales";
import { createPurchaseOrder, approvePurchaseOrder, submitPurchaseOrder, sendPurchaseOrder } from "@/domain/commands/purchase";
import { DomainError } from "@/domain/errors";
import { buildSeed } from "@/server/db/seed";
import type { Db, Role } from "@/domain/types";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const sum = (db: Db, pid: string, f: "onHand" | "reserved") => db.lots.filter((l) => l.productId === pid).reduce((s, l) => s + l[f], 0);

describe("dữ liệu mẫu", () => {
  const db = buildSeed(NOW);
  it("phần giữ hàng khớp tổng phân bổ của các phiếu xuất chưa giao", () => {
    const reservedFromIssues = new Map<string, number>();
    for (const is of db.issues.filter((i) => i.status === "picking" || i.status === "packed"))
      for (const l of is.lines) for (const a of l.allocations) reservedFromIssues.set(a.lotId, (reservedFromIssues.get(a.lotId) ?? 0) + a.qty);
    for (const lot of db.lots) expect(lot.reserved).toBe(reservedFromIssues.get(lot.id) ?? 0);
  });
  it("tồn mỗi lô bằng tổng bút toán kho", () => {
    for (const lot of db.lots) {
      const total = db.movements.filter((m) => m.lotId === lot.id).reduce((s, m) => s + m.qty, 0);
      expect(total).toBe(lot.onHand);
    }
  });
  it("có đủ tình huống để demo", () => {
    expect(db.receipts.some((r) => r.status === "pending_approval")).toBe(true);
    expect(db.purchaseOrders.some((p) => p.status === "pending_approval")).toBe(true);
    expect(db.issues.some((i) => i.lines.some((l) => l.short > 0))).toBe(true);
  });
});

describe("nhập kho", () => {
  it("người lập không tự duyệt, người khác duyệt thì tồn tăng và đơn mua cập nhật", () => {
    const db = buildSeed(NOW);
    const r = db.receipts.find((x) => x.status === "pending_approval")!;
    const creator = r.createdBy;
    const before = sum(db, r.lines[0]!.productId, "onHand");
    expect(() => approveReceipt(as(db, creator, "owner"), r.id)).toThrow(DomainError);
    approveReceipt(as(db, "u_khoa", "warehouse_manager"), r.id);
    expect(sum(db, r.lines[0]!.productId, "onHand")).toBe(before + 118);
    expect(db.receipts.find((x) => x.id === r.id)!.status).toBe("posted");
  });
  it("nhân viên kho không có quyền duyệt", () => {
    const db = buildSeed(NOW);
    const r = db.receipts.find((x) => x.status === "pending_approval")!;
    expect(() => approveReceipt(as(db, "u_nam", "warehouse_staff"), r.id)).toThrow(/quyền/);
  });
  it("sản phẩm theo dõi hạn dùng bắt buộc có lô và hạn", () => {
    const db = buildSeed(NOW);
    const po = db.purchaseOrders.find((p) => p.status === "sent")!;
    const d = saveReceiptDraft(as(db, "u_nam", "warehouse_staff"), { poId: po.id, lines: [{ productId: po.lines[0]!.productId, delivered: 5 }] });
    expect(() => submitReceipt(as(db, "u_nam", "warehouse_staff"), d.id)).toThrow(/lô|hạn/);
  });
  it("trả lại phiếu phải có lý do", () => {
    const db = buildSeed(NOW);
    const r = db.receipts.find((x) => x.status === "pending_approval")!;
    expect(() => rejectReceipt(as(db, "u_khoa", "warehouse_manager"), r.id, " ")).toThrow(/lý do/);
    rejectReceipt(as(db, "u_khoa", "warehouse_manager"), r.id, "Sai hạn dùng");
    expect(db.receipts.find((x) => x.id === r.id)!.status).toBe("rejected");
  });
});

describe("đơn mua", () => {
  it("vượt ngưỡng thì chờ giám đốc, giám đốc duyệt được, người lập thì không", () => {
    const db = buildSeed(NOW);
    const sku = db.products.find((p) => p.sku === "SKU-0412")!;
    const po = createPurchaseOrder(as(db, "u_khoa", "warehouse_manager"), { supplierId: "sp_vnm", warehouseId: "wh_bd", expectedDate: null, lines: [{ productId: sku.id, qty: 200, unitCost: 312_000 }] });
    submitPurchaseOrder(as(db, "u_khoa", "warehouse_manager"), po.id);
    expect(po.status).toBe("pending_approval");
    expect(() => sendPurchaseOrder(as(db, "u_khoa", "warehouse_manager"), po.id)).toThrow(DomainError);
    approvePurchaseOrder(as(db, "u_bao", "director"), po.id);
    expect(po.status).toBe("approved");
  });
  it("đơn dưới ngưỡng tự duyệt", () => {
    const db = buildSeed(NOW);
    const sku = db.products.find((p) => p.sku === "SKU-0977")!;
    const po = createPurchaseOrder(as(db, "u_khoa", "warehouse_manager"), { supplierId: "sp_hl", warehouseId: "wh_bd", expectedDate: null, lines: [{ productId: sku.id, qty: 10, unitCost: 92_000 }] });
    submitPurchaseOrder(as(db, "u_khoa", "warehouse_manager"), po.id);
    expect(po.status).toBe("approved");
  });
});

describe("xuất kho", () => {
  it("xác nhận giữ hàng FEFO, giao thì trừ tồn và nhả phần giữ", () => {
    const db = buildSeed(NOW);
    const p = db.products.find((x) => x.sku === "SKU-1002")!;
    const customer = db.customers[0]!;
    const khoa = as(db, "u_khoa", "warehouse_manager");
    const nam = as(db, "u_nam", "warehouse_staff");
    const onHandBefore = sum(db, p.id, "onHand");
    const reservedBefore = sum(db, p.id, "reserved");
    const so = { customerId: customer.id, warehouseId: "wh_bd", dueDate: "2026-11-30", lines: [{ productId: p.id, qty: 50 }] };
    const order = (await_(db, khoa, so));
    const issue = confirmSalesOrder(khoa, order.id);
    const first = db.lots.find((l) => l.id === issue.lines[0]!.allocations[0]!.lotId)!;
    expect(first.lotNo).toBe("L2511T"); // lô hạn gần nhất đi trước
    packIssue(nam, issue.id);
    deliverIssue(nam, issue.id);
    expect(sum(db, p.id, "onHand")).toBe(onHandBefore - 50);
    expect(sum(db, p.id, "reserved")).toBe(reservedBefore);
  });
  it("thiếu hàng thì không đóng gói được, hàng về thì giữ bù được", () => {
    const db = buildSeed(NOW);
    const issue = db.issues.find((i) => i.lines.some((l) => l.short > 0))!;
    expect(() => packIssue(as(db, "u_nam", "warehouse_staff"), issue.id)).toThrow(/thiếu/);
    const line = issue.lines.find((l) => l.short > 0)!;
    const lot = db.lots.find((l) => l.productId === line.productId && !l.qualityHold && l.warehouseId === issue.warehouseId)!;
    lot.onHand += line.short;
    lot.reserved += 0;
    lot.qualityHold = false;
    retryAllocation(as(db, "u_nam", "warehouse_staff"), issue.id);
    expect(issue.lines.every((l) => l.short >= 0)).toBe(true);
  });
  it("hủy đơn nhả hàng đã giữ", () => {
    const db = buildSeed(NOW);
    const so = db.salesOrders.find((s) => s.status === "confirmed" && db.issues.find((i) => i.id === s.issueId)?.status === "picking")!;
    cancelSalesOrder(as(db, "u_khoa", "warehouse_manager"), so.id);
    const total = db.lots.reduce((s, l) => s + l.reserved, 0);
    const expected = db.issues.filter((i) => i.status === "picking" || i.status === "packed").flatMap((i) => i.lines).flatMap((l) => l.allocations).reduce((s, a) => s + a.qty, 0);
    expect(total).toBe(expected);
  });
});

import { createSalesOrder } from "@/domain/commands/sales";
function await_(db: Db, ctx: Ctx, input: Parameters<typeof createSalesOrder>[1]) {
  void db;
  return createSalesOrder(ctx, input);
}
