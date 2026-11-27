import { DomainError } from "../errors";
import type { WhTransfer, WhTransferLine } from "../types";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, nowIso, productOf, today, type Ctx } from "./context";

/** Vị trí tạm ở kho nhận: hàng vừa nhận chờ cất vào vị trí thật (dùng "Chuyển vị trí" trên lô). */
export const TRANSFER_RECEIVE_LOCATION = "NHAN-CK";

export interface WhTransferInput {
  fromWarehouseId: string;
  toWarehouseId: string;
  expectedAt: string | null;
  note: string;
  lines: { lotId: string; qty: number }[];
}

/** Lập phiếu chuyển kho: giữ chỗ phần hàng chuyển ở kho gửi để không bị xuất cho đơn khác. */
export function createWhTransfer(ctx: Ctx, input: WhTransferInput): WhTransfer {
  assertCan(ctx, "stock.transfer");
  const from = mustFind(ctx.db.warehouses, input.fromWarehouseId, "kho gửi");
  const to = mustFind(ctx.db.warehouses, input.toWarehouseId, "kho nhận");
  if (from.id === to.id) throw new DomainError("Kho gửi và kho nhận phải khác nhau. Chuyển trong cùng kho thì dùng Chuyển vị trí trên lô hàng.");
  const wanted = input.lines.filter((l) => l.qty > 0);
  if (wanted.length === 0) throw new DomainError("Chọn ít nhất một lô và nhập số lượng chuyển.");
  const seen = new Set<string>();
  const lines: WhTransferLine[] = [];
  for (const l of wanted) {
    if (!Number.isInteger(l.qty)) throw new DomainError("Số lượng chuyển phải là số nguyên.");
    if (seen.has(l.lotId)) throw new DomainError("Mỗi lô chỉ xuất hiện một lần trong phiếu.");
    seen.add(l.lotId);
    const lot = mustFind(ctx.db.lots, l.lotId, "lô hàng");
    const p = productOf(ctx, lot.productId);
    if (lot.warehouseId !== from.id) throw new DomainError(`Lô ${lot.lotNo} không nằm ở ${from.name}.`);
    if (lot.qualityHold) throw new DomainError(`Lô ${lot.lotNo} đang tạm giữ chất lượng, không chuyển được.`, "conflict");
    if (lot.expiry && lot.expiry < today(ctx)) throw new DomainError(`Lô ${lot.lotNo} đã hết hạn, không chuyển sang kho khác. Lập phiếu hủy hoặc trả nhà cung cấp.`, "conflict");
    const free = lot.onHand - lot.reserved;
    if (l.qty > free) throw new DomainError(`${p.sku} lô ${lot.lotNo} chỉ chuyển được tối đa ${free} (phần còn lại đang giữ cho đơn xuất).`, "conflict");
    lines.push({ lotId: lot.id, productId: lot.productId, qty: l.qty });
  }
  for (const l of lines) mustFind(ctx.db.lots, l.lotId, "lô hàng").reserved += l.qty;
  const t: WhTransfer = {
    id: newId("wt"), no: nextNo(ctx, "CK"), fromWarehouseId: from.id, toWarehouseId: to.id, status: "packing", lines,
    expectedAt: input.expectedAt || null, note: input.note.trim(), createdBy: ctx.actor.id, createdAt: nowIso(ctx),
  };
  ctx.db.whTransfers.push(t);
  audit(ctx, "transfer.create", t.no, `Lập phiếu chuyển ${lines.reduce((s, l) => s + l.qty, 0)} đơn vị từ ${from.code} sang ${to.code}`);
  return t;
}

export function cancelWhTransfer(ctx: Ctx, id: string): void {
  assertCan(ctx, "stock.transfer");
  const t = mustFind(ctx.db.whTransfers, id, "phiếu chuyển kho");
  if (t.status !== "packing") throw new DomainError("Chỉ hủy được phiếu đang đóng hàng. Hàng đã rời kho thì chờ kho nhận xử lý.", "conflict");
  for (const l of t.lines) {
    const lot = ctx.db.lots.find((x) => x.id === l.lotId);
    if (lot) lot.reserved = Math.max(0, lot.reserved - l.qty);
  }
  t.status = "cancelled";
  audit(ctx, "transfer.cancel", t.no, "Hủy phiếu chuyển kho, trả lại phần giữ chỗ");
}

/** Xe rời kho gửi: trừ tồn kho gửi, hàng thành đang vận chuyển. */
export function sendWhTransfer(ctx: Ctx, id: string, vehicle: string, driver: string): void {
  assertCan(ctx, "stock.transfer");
  const t = mustFind(ctx.db.whTransfers, id, "phiếu chuyển kho");
  if (t.status !== "packing") throw new DomainError("Phiếu này không ở bước đóng hàng.", "conflict");
  if (!vehicle.trim()) throw new DomainError("Nhập biển số xe hoặc đơn vị vận chuyển.");
  for (const l of t.lines) {
    const lot = mustFind(ctx.db.lots, l.lotId, "lô hàng");
    if (lot.onHand < l.qty) throw new DomainError(`Lô ${lot.lotNo} không còn đủ ${l.qty} để xuất đi. Kiểm tra lại tồn.`, "conflict");
  }
  for (const l of t.lines) {
    const lot = mustFind(ctx.db.lots, l.lotId, "lô hàng");
    lot.onHand -= l.qty;
    lot.reserved = Math.max(0, lot.reserved - l.qty);
    addMovement(ctx, { type: "transfer_out", lot, qty: -l.qty, refNo: t.no });
  }
  t.status = "in_transit";
  t.vehicle = vehicle.trim();
  t.driver = driver.trim();
  t.sentBy = ctx.actor.id;
  t.sentAt = nowIso(ctx);
  audit(ctx, "transfer.send", t.no, `Xe ${t.vehicle} rời kho, trừ tồn kho gửi`);
}

/** Kho nhận xác nhận: nhập phần nhận được (trừ hỏng, từ chối) vào tồn kho nhận. Thiếu hoặc hỏng thì phiếu sang "Nhận lệch". */
export function receiveWhTransfer(ctx: Ctx, id: string, rows: { lotId: string; received: number; rejected: number }[]): "received" | "variance" {
  assertCan(ctx, "stock.transfer");
  const t = mustFind(ctx.db.whTransfers, id, "phiếu chuyển kho");
  if (t.status !== "in_transit") throw new DomainError("Phiếu này không ở trạng thái đang vận chuyển.", "conflict");
  const to = mustFind(ctx.db.warehouses, t.toWarehouseId, "kho nhận");
  const byLot = new Map(rows.map((r) => [r.lotId, r]));
  for (const l of t.lines) {
    const r = byLot.get(l.lotId);
    if (!r) throw new DomainError("Nhập số thực nhận cho tất cả các dòng.");
    if (!Number.isInteger(r.received) || !Number.isInteger(r.rejected) || r.received < 0 || r.rejected < 0) throw new DomainError("Số nhận và số hỏng phải là số nguyên không âm.");
    if (r.received > l.qty) throw new DomainError(`Nhận nhiều hơn số gửi (${l.qty}). Nếu gửi thiếu phiếu, nhờ kho gửi sửa phiếu.`, "conflict");
    if (r.rejected > r.received) throw new DomainError("Số hỏng, từ chối không được lớn hơn số nhận được.");
  }
  let lech = false;
  for (const l of t.lines) {
    const r = byLot.get(l.lotId)!;
    const src = mustFind(ctx.db.lots, l.lotId, "lô hàng");
    const good = r.received - r.rejected;
    l.receivedQty = r.received;
    l.rejectedQty = r.rejected;
    if (r.received !== l.qty || r.rejected > 0) lech = true;
    if (good <= 0) continue;
    let dest = ctx.db.lots.find((x) => x.id !== src.id && x.productId === src.productId && x.lotNo === src.lotNo && x.expiry === src.expiry && x.warehouseId === to.id && x.locationCode === TRANSFER_RECEIVE_LOCATION && !x.qualityHold);
    if (!dest) {
      dest = { ...src, id: newId("lot"), warehouseId: to.id, locationCode: TRANSFER_RECEIVE_LOCATION, onHand: 0, reserved: 0, qualityHold: false, receivedAt: nowIso(ctx) };
      ctx.db.lots.push(dest);
    }
    dest.onHand += good;
    addMovement(ctx, { type: "transfer_in", lot: dest, qty: good, refNo: t.no });
  }
  t.status = lech ? "variance" : "received";
  t.receivedBy = ctx.actor.id;
  t.receivedAt = nowIso(ctx);
  audit(ctx, "transfer.receive", t.no, lech ? "Nhận hàng chuyển kho, có chênh lệch" : "Nhận đủ hàng chuyển kho");
  return t.status as "received" | "variance";
}

/** Chốt chênh lệch: ghi nhận phần thiếu, hỏng là hao hụt trên đường. Cần quyền duyệt kiểm kê. */
export function closeWhTransferVariance(ctx: Ctx, id: string, note: string): void {
  assertCan(ctx, "count.approve");
  const t = mustFind(ctx.db.whTransfers, id, "phiếu chuyển kho");
  if (t.status !== "variance") throw new DomainError("Phiếu này không có chênh lệch chờ xử lý.", "conflict");
  if (!note.trim()) throw new DomainError("Nhập nguyên nhân và hướng xử lý chênh lệch để lưu vào nhật ký.");
  t.status = "closed";
  t.closeNote = note.trim();
  t.closedBy = ctx.actor.id;
  t.closedAt = nowIso(ctx);
  audit(ctx, "transfer.close", t.no, `Chốt chênh lệch: ${t.closeNote}`);
}

export function whTransferShortage(t: WhTransfer): { short: number; rejected: number } {
  let short = 0, rejected = 0;
  for (const l of t.lines) { short += l.qty - (l.receivedQty ?? l.qty); rejected += l.rejectedQty ?? 0; }
  return { short, rejected };
}
