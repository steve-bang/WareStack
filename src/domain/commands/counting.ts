import { DomainError } from "../errors";
import type { StockCount } from "../types";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, nowIso, type Ctx } from "./context";

/** Mở phiếu kiểm kê cho một kho: chụp số hệ thống của mọi lô đang có hàng. */
export function startCount(ctx: Ctx, warehouseId: string): StockCount {
  assertCan(ctx, "count.create");
  mustFind(ctx.db.warehouses, warehouseId, "kho");
  if (ctx.db.counts.some((c) => c.warehouseId === warehouseId && (c.status === "counting" || c.status === "pending_approval"))) {
    throw new DomainError("Kho này đang có phiếu kiểm kê chưa xong. Hoàn tất hoặc hủy phiếu đó trước.", "conflict");
  }
  const lines = ctx.db.lots
    .filter((l) => l.warehouseId === warehouseId && l.onHand > 0)
    .sort((a, b) => a.locationCode.localeCompare(b.locationCode) || a.lotNo.localeCompare(b.lotNo))
    .map((l) => ({ lotId: l.id, expected: l.onHand, counted: null as number | null }));
  if (lines.length === 0) throw new DomainError("Kho này chưa có lô nào để kiểm.");
  const count: StockCount = { id: newId("kk"), no: nextNo(ctx, "KK"), warehouseId, status: "counting", lines, createdBy: ctx.actor.id, createdAt: nowIso(ctx) };
  ctx.db.counts.push(count);
  audit(ctx, "count.start", count.no, `Mở kiểm kê ${lines.length} lô`);
  return count;
}

/** Lưu số đếm. Ô để trống nghĩa là chưa đếm. */
export function saveCount(ctx: Ctx, countId: string, counted: Record<string, number | null>): void {
  assertCan(ctx, "count.create");
  const c = mustFind(ctx.db.counts, countId, "phiếu kiểm kê");
  if (c.status !== "counting") throw new DomainError("Phiếu đã gửi duyệt, không sửa số đếm được nữa.", "conflict");
  for (const line of c.lines) {
    if (!(line.lotId in counted)) continue;
    const v = counted[line.lotId] ?? null;
    if (v !== null && (!Number.isInteger(v) || v < 0)) throw new DomainError("Số đếm phải là số nguyên không âm.");
    line.counted = v ?? null;
  }
}

export function submitCount(ctx: Ctx, countId: string): void {
  assertCan(ctx, "count.create");
  const c = mustFind(ctx.db.counts, countId, "phiếu kiểm kê");
  if (c.status !== "counting") throw new DomainError("Phiếu này không ở trạng thái đang đếm.", "conflict");
  const missing = c.lines.filter((l) => l.counted === null).length;
  if (missing > 0) throw new DomainError(`Còn ${missing} lô chưa nhập số đếm. Nhập 0 nếu lô không còn hàng.`);
  c.status = "pending_approval";
  c.submittedBy = ctx.actor.id;
  const diffs = c.lines.filter((l) => l.counted !== l.expected).length;
  audit(ctx, "count.submit", c.no, `Gửi duyệt, ${diffs} lô lệch`);
}

/** Duyệt phiếu: người duyệt phải khác người đếm. Số lệch được ghi thành bút toán điều chỉnh. */
export function approveCount(ctx: Ctx, countId: string): void {
  assertCan(ctx, "count.approve");
  const c = mustFind(ctx.db.counts, countId, "phiếu kiểm kê");
  if (c.status !== "pending_approval") throw new DomainError("Phiếu này chưa chờ duyệt.", "conflict");
  if (c.submittedBy === ctx.actor.id || c.createdBy === ctx.actor.id) throw new DomainError("Người kiểm không tự duyệt phiếu của mình. Nhờ người khác duyệt.", "forbidden");
  const plan = c.lines.map((line) => {
    const lot = mustFind(ctx.db.lots, line.lotId, "lô hàng");
    const diff = (line.counted ?? 0) - line.expected;
    if (lot.onHand + diff < lot.reserved) {
      throw new DomainError(`Lô ${lot.lotNo} sau điều chỉnh còn ${lot.onHand + diff}, ít hơn số đang giữ cho đơn xuất (${lot.reserved}). Xử lý đơn xuất trước.`, "conflict");
    }
    return { lot, diff };
  });
  let changed = 0;
  for (const { lot, diff } of plan) {
    if (diff === 0) continue;
    lot.onHand += diff;
    addMovement(ctx, { type: "adjust", lot, qty: diff, refNo: c.no });
    changed++;
  }
  c.status = "posted";
  c.approvedBy = ctx.actor.id;
  c.approvedAt = nowIso(ctx);
  audit(ctx, "count.approve", c.no, `Duyệt, điều chỉnh ${changed} lô`);
}

export function cancelCount(ctx: Ctx, countId: string): void {
  assertCan(ctx, "count.create");
  const c = mustFind(ctx.db.counts, countId, "phiếu kiểm kê");
  if (c.status === "posted" || c.status === "cancelled") throw new DomainError("Phiếu đã xong, không hủy được.", "conflict");
  c.status = "cancelled";
  audit(ctx, "count.cancel", c.no, "Hủy phiếu");
}
