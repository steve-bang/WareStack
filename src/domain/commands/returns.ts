import { DomainError } from "../errors";
import type { CustomerReturn, ReturnLine } from "../types";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, nowIso, type Ctx } from "./context";

export const RETURN_LOCATION = "HANG-TRA";

/** Số lượng của một lô đã giao cho phiếu xuất này và còn trả được (trừ phần đã trả hoặc đang chờ duyệt). */
export function returnableQty(db: Ctx["db"], issueId: string, lotId: string): number {
  const issue = db.issues.find((i) => i.id === issueId);
  if (!issue || issue.status !== "delivered") return 0;
  const delivered = issue.lines.flatMap((l) => l.allocations).filter((a) => a.lotId === lotId).reduce((s, a) => s + a.qty, 0);
  const used = db.returns.filter((r) => r.issueId === issueId && r.status !== "rejected").flatMap((r) => r.lines).filter((l) => l.lotId === lotId).reduce((s, l) => s + l.qty, 0);
  return Math.max(0, delivered - used);
}

export function createReturn(ctx: Ctx, issueId: string, lines: { lotId: string; qty: number; condition: "good" | "damaged" }[], reason: string): CustomerReturn {
  assertCan(ctx, "return.create");
  const issue = mustFind(ctx.db.issues, issueId, "phiếu xuất");
  if (issue.status !== "delivered") throw new DomainError("Chỉ nhận hàng trả cho phiếu xuất đã giao.", "conflict");
  const used = lines.filter((l) => l.qty > 0);
  if (used.length === 0) throw new DomainError("Nhập số lượng trả ít nhất cho một lô.");
  const out: ReturnLine[] = [];
  for (const l of used) {
    if (!Number.isInteger(l.qty)) throw new DomainError("Số lượng trả phải là số nguyên.");
    const max = returnableQty(ctx.db, issueId, l.lotId);
    const lot = mustFind(ctx.db.lots, l.lotId, "lô hàng");
    if (l.qty > max) throw new DomainError(`Lô ${lot.lotNo} chỉ còn trả được tối đa ${max} (đã tính phần trả trước đó).`, "conflict");
    out.push({ lotId: l.lotId, productId: lot.productId, qty: l.qty, condition: l.condition });
  }
  const ret: CustomerReturn = {
    id: newId("rt"), no: nextNo(ctx, "TH"), issueId, customerId: issue.customerId, warehouseId: issue.warehouseId, status: "pending_approval",
    lines: out, reason: reason.trim(), createdBy: ctx.actor.id, createdAt: nowIso(ctx),
  };
  ctx.db.returns.push(ret);
  audit(ctx, "return.create", ret.no, `Khách trả ${out.reduce((s, l) => s + l.qty, 0)} từ ${issue.no}`);
  return ret;
}

/** Duyệt phiếu trả: người duyệt khác người lập. Hàng tốt nhập lại lô gốc, hàng hỏng vào lô tạm giữ ở vị trí HANG-TRA. */
export function approveReturn(ctx: Ctx, id: string): void {
  assertCan(ctx, "return.approve");
  const r = mustFind(ctx.db.returns, id, "phiếu trả hàng");
  if (r.status !== "pending_approval") throw new DomainError("Phiếu này không chờ duyệt.", "conflict");
  if (r.createdBy === ctx.actor.id) throw new DomainError("Người lập không tự duyệt phiếu trả hàng. Nhờ người khác duyệt.", "forbidden");
  for (const line of r.lines) {
    const origin = mustFind(ctx.db.lots, line.lotId, "lô hàng");
    if (line.condition === "good") {
      origin.onHand += line.qty;
      addMovement(ctx, { type: "return", lot: origin, qty: line.qty, refNo: r.no });
    } else {
      let held = ctx.db.lots.find((l) => l.productId === origin.productId && l.lotNo === origin.lotNo && l.expiry === origin.expiry && l.warehouseId === origin.warehouseId && l.locationCode === RETURN_LOCATION && l.qualityHold);
      if (!held) {
        held = { ...origin, id: newId("lot"), locationCode: RETURN_LOCATION, onHand: 0, reserved: 0, qualityHold: true, receivedAt: nowIso(ctx) };
        ctx.db.lots.push(held);
      }
      held.onHand += line.qty;
      addMovement(ctx, { type: "return", lot: held, qty: line.qty, refNo: r.no });
    }
  }
  r.status = "posted";
  r.decidedBy = ctx.actor.id;
  r.decidedAt = nowIso(ctx);
  audit(ctx, "return.approve", r.no, "Duyệt phiếu trả hàng, tồn đã cập nhật");
}

export function rejectReturn(ctx: Ctx, id: string, reason: string): void {
  assertCan(ctx, "return.approve");
  const r = mustFind(ctx.db.returns, id, "phiếu trả hàng");
  if (r.status !== "pending_approval") throw new DomainError("Phiếu này không chờ duyệt.", "conflict");
  if (!reason.trim()) throw new DomainError("Nhập lý do từ chối để người lập biết sửa gì.");
  r.status = "rejected";
  r.decidedBy = ctx.actor.id;
  r.decidedAt = nowIso(ctx);
  r.rejectReason = reason.trim();
  audit(ctx, "return.reject", r.no, `Từ chối: ${reason.trim()}`);
}
