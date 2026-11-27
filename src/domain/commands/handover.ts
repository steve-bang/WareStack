import { DomainError } from "../errors";
import type { Handover } from "../types";
import { assertCan, audit, mustFind, newId, nextNo, nowIso, today, type Ctx } from "./context";

/** Ảnh chụp tình hình kho tại thời điểm bàn giao. */
export function handoverSnapshot(db: Ctx["db"], warehouseId: string, todayIso: string): Handover["snapshot"] {
  const open = db.issues.filter((i) => i.warehouseId === warehouseId && (i.status === "picking" || i.status === "packed"));
  const pendingApprovals = db.receipts.filter((r) => r.warehouseId === warehouseId && r.status === "pending_approval").length
    + db.returns.filter((r) => r.warehouseId === warehouseId && r.status === "pending_approval").length
    + db.counts.filter((c) => c.warehouseId === warehouseId && c.status === "pending_approval").length;
  const lots = db.lots.filter((l) => l.warehouseId === warehouseId && l.onHand > 0);
  return {
    openIssues: open.length,
    lateIssues: open.filter((i) => i.dueDate < todayIso).length,
    pendingApprovals,
    inTransit: db.whTransfers.filter((t) => t.status === "in_transit" && (t.fromWarehouseId === warehouseId || t.toWarehouseId === warehouseId)).length,
    holds: lots.filter((l) => l.qualityHold).length,
    expired: lots.filter((l) => l.expiry && l.expiry < todayIso).length,
  };
}

export function createHandover(ctx: Ctx, warehouseId: string, note: string): Handover {
  assertCan(ctx, "inventory.view");
  mustFind(ctx.db.warehouses, warehouseId, "kho");
  if (!note.trim()) throw new DomainError("Ghi ít nhất một dòng cho ca sau: việc đang dở, hàng cần để ý.");
  if (note.length > 2000) throw new DomainError("Ghi chú tối đa 2000 ký tự.");
  const h: Handover = { id: newId("ho"), no: nextNo(ctx, "BG"), warehouseId, fromUserId: ctx.actor.id, createdAt: nowIso(ctx), note: note.trim(), snapshot: handoverSnapshot(ctx.db, warehouseId, today(ctx)) };
  ctx.db.handovers.push(h);
  audit(ctx, "handover.create", h.no, "Bàn giao ca");
  return h;
}

export function acknowledgeHandover(ctx: Ctx, id: string): void {
  assertCan(ctx, "inventory.view");
  const h = mustFind(ctx.db.handovers, id, "phiếu bàn giao");
  if (h.ackAt) throw new DomainError("Phiếu này đã được xác nhận.", "conflict");
  if (h.fromUserId === ctx.actor.id) throw new DomainError("Người bàn giao không tự xác nhận. Nhờ người nhận ca xác nhận.", "forbidden");
  h.ackBy = ctx.actor.id;
  h.ackAt = nowIso(ctx);
  audit(ctx, "handover.ack", h.no, "Nhận bàn giao ca");
}

export function markNotificationsSeen(ctx: Ctx): void {
  const u = mustFind(ctx.db.users, ctx.actor.id, "người dùng");
  u.notifSeenAt = nowIso(ctx);
}
