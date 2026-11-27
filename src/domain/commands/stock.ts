import { DomainError } from "../errors";
import { availableQty } from "../rules";
import { addMovement, assertCan, audit, mustFind, today, type Ctx } from "./context";

/** Hủy hàng (hết hạn, hỏng). Chỉ hủy được phần không đang giữ cho đơn xuất. */
export function disposeLot(ctx: Ctx, lotId: string, qty: number, reason: string): void {
  assertCan(ctx, "stock.dispose");
  const lot = mustFind(ctx.db.lots, lotId, "lô hàng");
  if (!Number.isInteger(qty) || qty <= 0) throw new DomainError("Số lượng hủy phải là số nguyên lớn hơn 0.");
  if (!reason.trim()) throw new DomainError("Nhập lý do hủy.");
  const free = lot.onHand - lot.reserved;
  if (qty > free) throw new DomainError(`Chỉ hủy được tối đa ${free} (phần còn lại đang giữ cho đơn xuất).`, "conflict");
  lot.onHand -= qty;
  addMovement(ctx, { type: "dispose", lot, qty: -qty, refNo: "HUY" });
  audit(ctx, "stock.dispose", lot.lotNo, `Hủy ${qty}. Lý do: ${reason.trim()}`);
}

export function setQualityHold(ctx: Ctx, lotId: string, hold: boolean, reason: string): void {
  assertCan(ctx, "stock.dispose");
  const lot = mustFind(ctx.db.lots, lotId, "lô hàng");
  if (hold && !reason.trim()) throw new DomainError("Nhập lý do tạm giữ.");
  lot.qualityHold = hold;
  audit(ctx, hold ? "stock.hold" : "stock.release", lot.lotNo, hold ? `Tạm giữ chất lượng: ${reason.trim()}` : "Bỏ tạm giữ");
}

export function lotAvailable(ctx: Ctx, lotId: string): number {
  return availableQty(mustFind(ctx.db.lots, lotId, "lô hàng"), today(ctx));
}
