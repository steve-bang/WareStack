import { DomainError } from "../errors";
import { allocateFefo } from "../rules";
import type { Issue, IssueLine, SalesOrder } from "../types";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, nowIso, productOf, today, type Ctx } from "./context";

export interface CreateSoInput {
  customerId: string;
  warehouseId: string;
  dueDate: string;
  lines: { productId: string; qty: number }[];
}

export function createSalesOrder(ctx: Ctx, input: CreateSoInput): SalesOrder {
  assertCan(ctx, "issue.create");
  mustFind(ctx.db.customers, input.customerId, "khách hàng");
  mustFind(ctx.db.warehouses, input.warehouseId, "kho");
  if (input.lines.length === 0) throw new DomainError("Đơn bán cần ít nhất một dòng hàng.");
  const seen = new Set<string>();
  for (const l of input.lines) {
    const p = productOf(ctx, l.productId);
    if (p.status === "stopped") throw new DomainError(`${p.sku} đã ngừng kinh doanh.`);
    if (seen.has(l.productId)) throw new DomainError("Một sản phẩm chỉ nên xuất hiện một lần trong đơn. Hãy gộp số lượng.");
    seen.add(l.productId);
    if (!Number.isInteger(l.qty) || l.qty <= 0) throw new DomainError("Số lượng phải là số nguyên lớn hơn 0.");
  }
  const so: SalesOrder = {
    id: newId("so"), no: nextNo(ctx, "SO"), customerId: input.customerId, warehouseId: input.warehouseId, status: "draft",
    dueDate: input.dueDate, lines: input.lines.map((l) => ({ ...l })), createdBy: ctx.actor.id, createdAt: nowIso(ctx), issueId: null,
  };
  ctx.db.salesOrders.push(so);
  audit(ctx, "so.create", so.no, "Tạo đơn bán nháp");
  return so;
}

function reserve(ctx: Ctx, warehouseId: string, productId: string, qty: number): Pick<IssueLine, "allocations" | "short"> {
  const lots = ctx.db.lots.filter((l) => l.warehouseId === warehouseId && l.productId === productId);
  const { allocations, short } = allocateFefo(lots, qty, today(ctx));
  for (const a of allocations) {
    const lot = lots.find((l) => l.id === a.lotId)!;
    lot.reserved += a.qty;
  }
  return { allocations, short };
}

function release(ctx: Ctx, line: IssueLine): void {
  for (const a of line.allocations) {
    const lot = ctx.db.lots.find((l) => l.id === a.lotId);
    if (lot) lot.reserved = Math.max(0, lot.reserved - a.qty);
  }
  line.allocations = [];
}

/** Xác nhận đơn bán: sinh phiếu xuất và giữ hàng theo hạn dùng gần nhất. Thiếu hàng vẫn tạo phiếu, đánh dấu phần thiếu. */
export function confirmSalesOrder(ctx: Ctx, id: string): Issue {
  assertCan(ctx, "issue.create");
  const so = mustFind(ctx.db.salesOrders, id, "đơn bán");
  if (so.status !== "draft") throw new DomainError("Đơn này đã được xác nhận hoặc đã hủy.", "conflict");
  const lines: IssueLine[] = so.lines.map((l) => ({ productId: l.productId, qty: l.qty, ...reserve(ctx, so.warehouseId, l.productId, l.qty), picked: 0 }));
  const issue: Issue = {
    id: newId("is"), no: nextNo(ctx, "PX"), soId: so.id, customerId: so.customerId, warehouseId: so.warehouseId, status: "picking",
    dueDate: so.dueDate, lines, createdBy: ctx.actor.id, createdAt: nowIso(ctx), deliveredAt: null,
  };
  ctx.db.issues.push(issue);
  so.status = "confirmed";
  so.issueId = issue.id;
  const short = lines.reduce((s, l) => s + l.short, 0);
  audit(ctx, "so.confirm", so.no, short > 0 ? `Xác nhận, sinh ${issue.no}, thiếu hàng ${short}` : `Xác nhận, sinh ${issue.no}, đã giữ đủ hàng`);
  return issue;
}

export function cancelSalesOrder(ctx: Ctx, id: string): SalesOrder {
  assertCan(ctx, "issue.create");
  const so = mustFind(ctx.db.salesOrders, id, "đơn bán");
  if (so.status === "cancelled") return so;
  if (so.issueId) {
    const issue = mustFind(ctx.db.issues, so.issueId, "phiếu xuất");
    if (issue.status === "delivered") throw new DomainError("Đơn đã giao, không hủy được. Dùng phiếu khách trả hàng.", "conflict");
    issue.lines.forEach((l) => release(ctx, l));
    issue.status = "cancelled";
  }
  so.status = "cancelled";
  audit(ctx, "so.cancel", so.no, "Hủy đơn bán, nhả hàng đã giữ");
  return so;
}

/** Thử giữ lại phần còn thiếu, ví dụ sau khi hàng mới về. */
export function retryAllocation(ctx: Ctx, issueId: string): Issue {
  assertCan(ctx, "issue.process");
  const issue = mustFind(ctx.db.issues, issueId, "phiếu xuất");
  if (issue.status !== "picking") throw new DomainError("Chỉ giữ hàng bù khi phiếu đang soạn.", "conflict");
  for (const l of issue.lines) {
    if (l.short <= 0) continue;
    const r = reserve(ctx, issue.warehouseId, l.productId, l.short);
    for (const a of r.allocations) {
      const existing = l.allocations.find((x) => x.lotId === a.lotId);
      if (existing) existing.qty += a.qty;
      else l.allocations.push(a);
    }
    l.short = r.short;
  }
  audit(ctx, "issue.reallocate", issue.no, "Giữ hàng bù cho phần thiếu");
  return issue;
}

/** Xác nhận đã soạn và đóng gói: phiếu phải giữ đủ hàng. */
export function packIssue(ctx: Ctx, id: string): Issue {
  assertCan(ctx, "issue.process");
  const issue = mustFind(ctx.db.issues, id, "phiếu xuất");
  if (issue.status !== "picking") throw new DomainError("Phiếu này không ở trạng thái đang soạn.", "conflict");
  if (issue.lines.some((l) => l.short > 0)) throw new DomainError("Phiếu còn thiếu hàng. Giữ hàng bù khi hàng về, hoặc hủy đơn.");
  for (const l of issue.lines) {
    for (const a of l.allocations) {
      const held = mustFind(ctx.db.lots, a.lotId, "lô hàng");
      if (held.qualityHold) throw new DomainError(`Lô ${held.lotNo} đang tạm giữ chất lượng hoặc thu hồi, không xuất được. Giữ hàng từ lô khác hoặc bỏ tạm giữ.`, "conflict");
    }
  }
  for (const l of issue.lines) l.picked = l.qty;
  issue.status = "packed";
  audit(ctx, "issue.pack", issue.no, "Đã soạn và đóng gói");
  return issue;
}

/** Xuất kho: trừ tồn và bỏ phần giữ. */
export function deliverIssue(ctx: Ctx, id: string): Issue {
  assertCan(ctx, "issue.process");
  const issue = mustFind(ctx.db.issues, id, "phiếu xuất");
  if (issue.status !== "packed") throw new DomainError("Cần soạn và đóng gói xong trước khi giao.", "conflict");
  for (const l of issue.lines) {
    for (const a of l.allocations) {
      const held = mustFind(ctx.db.lots, a.lotId, "lô hàng");
      if (held.qualityHold) throw new DomainError(`Lô ${held.lotNo} đang tạm giữ chất lượng hoặc thu hồi, không xuất được. Giữ hàng từ lô khác hoặc bỏ tạm giữ.`, "conflict");
    }
  }
  for (const l of issue.lines) {
    for (const a of l.allocations) {
      const lot = mustFind(ctx.db.lots, a.lotId, "lô hàng");
      if (lot.onHand < a.qty) throw new DomainError(`Lô ${lot.lotNo} không đủ tồn để xuất.`, "conflict");
      lot.onHand -= a.qty;
      lot.reserved = Math.max(0, lot.reserved - a.qty);
      addMovement(ctx, { type: "issue", lot, qty: -a.qty, refNo: issue.no });
    }
  }
  issue.status = "delivered";
  issue.deliveredAt = nowIso(ctx);
  audit(ctx, "issue.deliver", issue.no, "Xuất kho, tồn kho đã giảm");
  return issue;
}
