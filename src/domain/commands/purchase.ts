import { DomainError } from "../errors";
import { poNeedsApproval, poTotal } from "../rules";
import type { PoLine, PurchaseOrder } from "../types";
import { assertCan, audit, mustFind, newId, nextNo, nowIso, productOf, type Ctx } from "./context";

export interface CreatePoInput {
  supplierId: string;
  warehouseId: string;
  expectedDate: string | null;
  note?: string;
  lines: { productId: string; qty: number; unitCost: number }[];
}

export function createPurchaseOrder(ctx: Ctx, input: CreatePoInput): PurchaseOrder {
  assertCan(ctx, "po.create");
  mustFind(ctx.db.suppliers, input.supplierId, "nhà cung cấp");
  mustFind(ctx.db.warehouses, input.warehouseId, "kho");
  if (input.lines.length === 0) throw new DomainError("Đơn mua cần ít nhất một dòng hàng.");
  const seen = new Set<string>();
  const lines: PoLine[] = input.lines.map((l) => {
    productOf(ctx, l.productId);
    if (seen.has(l.productId)) throw new DomainError("Một sản phẩm chỉ nên xuất hiện một lần trong đơn. Hãy gộp số lượng.");
    seen.add(l.productId);
    if (!Number.isInteger(l.qty) || l.qty <= 0) throw new DomainError("Số lượng phải là số nguyên lớn hơn 0.");
    if (!Number.isInteger(l.unitCost) || l.unitCost < 0) throw new DomainError("Đơn giá không hợp lệ.");
    return { productId: l.productId, qty: l.qty, unitCost: l.unitCost, receivedQty: 0 };
  });
  const po: PurchaseOrder = {
    id: newId("po"), no: nextNo(ctx, "PO"), supplierId: input.supplierId, warehouseId: input.warehouseId, status: "draft",
    expectedDate: input.expectedDate, lines, createdBy: ctx.actor.id, createdAt: nowIso(ctx), approvedBy: null, note: input.note ?? "",
  };
  ctx.db.purchaseOrders.push(po);
  audit(ctx, "po.create", po.no, "Tạo đơn mua nháp");
  return po;
}

/** Gửi duyệt: vượt ngưỡng thì chờ Giám đốc, không thì duyệt luôn. */
export function submitPurchaseOrder(ctx: Ctx, id: string): PurchaseOrder {
  assertCan(ctx, "po.create");
  const po = mustFind(ctx.db.purchaseOrders, id, "đơn mua");
  if (po.status !== "draft") throw new DomainError("Chỉ đơn nháp mới gửi duyệt được.", "conflict");
  if (poNeedsApproval(poTotal(po.lines), ctx.db.company.policy)) {
    po.status = "pending_approval";
    audit(ctx, "po.submit", po.no, "Gửi giám đốc duyệt vì vượt ngưỡng");
  } else {
    po.status = "approved";
    po.approvedBy = ctx.actor.id;
    audit(ctx, "po.approve", po.no, "Tự duyệt vì dưới ngưỡng");
  }
  return po;
}

export function approvePurchaseOrder(ctx: Ctx, id: string): PurchaseOrder {
  assertCan(ctx, "po.approve");
  const po = mustFind(ctx.db.purchaseOrders, id, "đơn mua");
  if (po.status !== "pending_approval") throw new DomainError("Đơn này không ở trạng thái chờ duyệt.", "conflict");
  if (po.createdBy === ctx.actor.id) throw new DomainError("Người lập đơn không được tự duyệt đơn của mình.", "forbidden");
  po.status = "approved";
  po.approvedBy = ctx.actor.id;
  audit(ctx, "po.approve", po.no, "Duyệt đơn mua");
  return po;
}

export function sendPurchaseOrder(ctx: Ctx, id: string): PurchaseOrder {
  assertCan(ctx, "po.create");
  const po = mustFind(ctx.db.purchaseOrders, id, "đơn mua");
  if (po.status !== "approved") throw new DomainError("Đơn cần được duyệt trước khi gửi nhà cung cấp.", "conflict");
  po.status = "sent";
  audit(ctx, "po.send", po.no, "Gửi đơn cho nhà cung cấp");
  return po;
}

export function cancelPurchaseOrder(ctx: Ctx, id: string): PurchaseOrder {
  assertCan(ctx, "po.create");
  const po = mustFind(ctx.db.purchaseOrders, id, "đơn mua");
  if (po.status === "complete" || po.status === "cancelled" || po.lines.some((l) => l.receivedQty > 0)) {
    throw new DomainError("Đơn đã nhận hàng hoặc đã đóng, không hủy được.", "conflict");
  }
  po.status = "cancelled";
  audit(ctx, "po.cancel", po.no, "Hủy đơn mua");
  return po;
}
