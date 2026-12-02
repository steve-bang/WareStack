import { DomainError } from "../errors";
import { traceLot } from "../trace";
import type { Recall } from "../types";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, nowIso, productOf, type Ctx } from "./context";

export const QUARANTINE_LOCATION = "BIET-TRU";

/** Mở đợt thu hồi một lô: tạm giữ mọi dòng tồn của lô, lập danh sách khách đã nhận để thông báo. */
export function createRecall(ctx: Ctx, input: { productId: string; lotNo: string; reason: string }): Recall {
  assertCan(ctx, "recall.manage");
  const p = productOf(ctx, input.productId);
  if (!input.reason.trim()) throw new DomainError("Nhập lý do thu hồi.");
  const trace = traceLot(ctx.db, input.productId, input.lotNo);
  if (!trace) throw new DomainError("Không tìm thấy lô này trong kho.", "not_found");
  if (ctx.db.recalls.some((r) => r.status === "open" && r.productId === input.productId && r.lotNo === input.lotNo)) {
    throw new DomainError("Lô này đang có một đợt thu hồi chưa đóng.", "conflict");
  }
  for (const lot of trace.lots) lot.qualityHold = true;
  const recall: Recall = {
    id: newId("rc"), no: nextNo(ctx, "THH"), productId: input.productId, lotNo: input.lotNo, reason: input.reason.trim(), status: "open",
    notices: trace.customers.filter((c) => c.holding > 0).map((c) => ({ customerId: c.customerId, delivered: c.holding, issueNos: c.issues.map((i) => i.no), acknowledgedAt: null, acknowledgedBy: null, returned: 0, note: "" })),
    createdBy: ctx.actor.id, createdAt: nowIso(ctx),
  };
  ctx.db.recalls.push(recall);
  audit(ctx, "recall.create", recall.no, `Thu hồi ${p.sku} lô ${input.lotNo}: ${recall.reason}. Đã tạm giữ ${trace.onHand} trong kho, ${recall.notices.length} khách cần thông báo.`);
  return recall;
}

function openRecall(ctx: Ctx, id: string): Recall {
  const r = mustFind(ctx.db.recalls, id, "đợt thu hồi");
  if (r.status !== "open") throw new DomainError("Đợt thu hồi này đã đóng.", "conflict");
  return r;
}

function noticeOf(r: Recall, customerId: string) {
  const n = r.notices.find((x) => x.customerId === customerId);
  if (!n) throw new DomainError("Khách này không có trong đợt thu hồi.", "not_found");
  return n;
}

/** Ghi nhận khách đã nhận thông báo (gọi điện, email). */
export function acknowledgeNotice(ctx: Ctx, id: string, customerId: string, note: string): void {
  assertCan(ctx, "recall.manage");
  const r = openRecall(ctx, id);
  const n = noticeOf(r, customerId);
  n.acknowledgedAt = nowIso(ctx);
  n.acknowledgedBy = ctx.actor.id;
  if (note.trim()) n.note = note.trim();
  audit(ctx, "recall.ack", r.no, `Khách ${ctx.db.customers.find((c) => c.id === customerId)?.name ?? customerId} xác nhận đã nhận thông báo`);
}

/** Nhận lại hàng thu hồi từ khách vào khu biệt trữ (tạm giữ, không xuất được). */
export function receiveRecalled(ctx: Ctx, id: string, customerId: string, qty: number, warehouseId?: string): void {
  assertCan(ctx, "recall.manage");
  const r = openRecall(ctx, id);
  const n = noticeOf(r, customerId);
  if (!Number.isInteger(qty) || qty <= 0) throw new DomainError("Số lượng nhận lại phải là số nguyên lớn hơn 0.");
  const left = n.delivered - n.returned;
  if (qty > left) throw new DomainError(`Khách này chỉ còn ${left} chưa trả.`, "conflict");
  const trace = traceLot(ctx.db, r.productId, r.lotNo)!;
  const whId = warehouseId ?? trace.lots[0]?.warehouseId ?? ctx.db.warehouses[0]?.id;
  if (!whId) throw new DomainError("Chưa có kho nào để nhận hàng.");
  const origin = trace.lots[0]!;
  let held = ctx.db.lots.find((l) => l.productId === r.productId && l.lotNo === r.lotNo && l.warehouseId === whId && l.locationCode === QUARANTINE_LOCATION);
  if (!held) {
    held = { ...origin, id: newId("lot"), warehouseId: whId, locationCode: QUARANTINE_LOCATION, onHand: 0, reserved: 0, qualityHold: true, receivedAt: nowIso(ctx) };
    ctx.db.lots.push(held);
  }
  held.qualityHold = true;
  held.onHand += qty;
  addMovement(ctx, { type: "return", lot: held, qty, refNo: r.no });
  n.returned += qty;
  if (!n.acknowledgedAt) { n.acknowledgedAt = nowIso(ctx); n.acknowledgedBy = ctx.actor.id; }
  audit(ctx, "recall.receive", r.no, `Nhận lại ${qty} từ ${ctx.db.customers.find((c) => c.id === customerId)?.name ?? customerId} vào khu biệt trữ`);
}

/** Đóng đợt: mọi khách phải đã xác nhận đã nhận thông báo. Hàng vẫn tạm giữ, xử lý (hủy, trả nhà cung cấp) theo từng lô. */
export function closeRecall(ctx: Ctx, id: string, note: string): void {
  assertCan(ctx, "recall.manage");
  const r = openRecall(ctx, id);
  const unack = r.notices.filter((n) => !n.acknowledgedAt);
  if (unack.length > 0) throw new DomainError(`Còn ${unack.length} khách chưa xác nhận đã nhận thông báo. Liên hệ họ trước khi đóng đợt.`, "conflict");
  if (!note.trim()) throw new DomainError("Nhập kết quả xử lý để lưu hồ sơ.");
  r.status = "closed";
  r.closedBy = ctx.actor.id;
  r.closedAt = nowIso(ctx);
  r.closeNote = note.trim();
  audit(ctx, "recall.close", r.no, `Đóng đợt thu hồi: ${r.closeNote}`);
}

/** Tổng số khách chưa xác nhận và tổng số lượng chưa thu hồi của một đợt. */
export function recallProgress(r: Recall): { unacknowledged: number; outstanding: number; shipped: number; returned: number } {
  const shipped = r.notices.reduce((t, n) => t + n.delivered, 0);
  const returned = r.notices.reduce((t, n) => t + n.returned, 0);
  return { unacknowledged: r.notices.filter((n) => !n.acknowledgedAt).length, outstanding: shipped - returned, shipped, returned };
}
