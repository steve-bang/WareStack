import { DomainError } from "../errors";
import { receivedIntoStock } from "../rules";
import type { Lot, PurchaseOrder, Receipt, ReceiptLine } from "../types";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, nowIso, productOf, today, type Ctx } from "./context";

export interface ReceiptLineInput {
  productId: string;
  ordered?: number;
  delivered: number;
  rejected?: number;
  rejectReason?: string;
  lotNo?: string;
  expiry?: string | null;
  locationCode?: string;
}

export interface SaveReceiptInput {
  /** Có thì sửa phiếu nháp, không có thì tạo mới. */
  receiptId?: string;
  poId?: string | null;
  supplierId?: string;
  warehouseId?: string;
  note?: string;
  lines: ReceiptLineInput[];
}

const DEFAULT_LOCATION = "NHAN-01";

function normalizeLine(ctx: Ctx, l: ReceiptLineInput): ReceiptLine {
  productOf(ctx, l.productId);
  const delivered = l.delivered;
  const rejected = l.rejected ?? 0;
  if (!Number.isInteger(delivered) || delivered < 0) throw new DomainError("Số lượng giao phải là số nguyên không âm.");
  if (!Number.isInteger(rejected) || rejected < 0 || rejected > delivered) throw new DomainError("Số lượng từ chối không được lớn hơn số lượng giao.");
  return {
    productId: l.productId,
    ordered: l.ordered ?? 0,
    delivered,
    rejected,
    rejectReason: l.rejectReason?.trim() ?? "",
    lotNo: l.lotNo?.trim() ?? "",
    expiry: l.expiry || null,
    locationCode: l.locationCode?.trim() || DEFAULT_LOCATION,
  };
}

/** Tạo hoặc sửa phiếu nhập nháp. Nếu có đơn mua, các dòng mặc định lấy phần còn thiếu của đơn. */
export function saveReceiptDraft(ctx: Ctx, input: SaveReceiptInput): Receipt {
  assertCan(ctx, "receipt.create");
  let po: PurchaseOrder | null = null;
  if (input.poId) {
    po = mustFind(ctx.db.purchaseOrders, input.poId, "đơn mua");
    if (po.status !== "sent" && po.status !== "partial") throw new DomainError("Chỉ nhận hàng theo đơn đã gửi nhà cung cấp.", "conflict");
  }
  const lines = input.lines.map((l) => {
    const poLine = po?.lines.find((x) => x.productId === l.productId);
    return normalizeLine(ctx, { ...l, ordered: poLine ? poLine.qty - poLine.receivedQty : (l.ordered ?? 0) });
  });
  if (lines.length === 0) throw new DomainError("Phiếu nhập cần ít nhất một dòng hàng.");

  if (input.receiptId) {
    const r = mustFind(ctx.db.receipts, input.receiptId, "phiếu nhập");
    if (r.status !== "draft" && r.status !== "rejected") throw new DomainError("Chỉ sửa được phiếu nháp hoặc phiếu bị trả lại.", "conflict");
    r.lines = lines;
    r.note = input.note ?? r.note;
    r.status = "draft";
    return r;
  }
  const supplierId = po?.supplierId ?? input.supplierId;
  const warehouseId = po?.warehouseId ?? input.warehouseId;
  if (!supplierId) throw new DomainError("Chọn nhà cung cấp.");
  if (!warehouseId) throw new DomainError("Chọn kho nhận.");
  mustFind(ctx.db.suppliers, supplierId, "nhà cung cấp");
  mustFind(ctx.db.warehouses, warehouseId, "kho");
  const receipt: Receipt = {
    id: newId("rc"), no: nextNo(ctx, "PNK"), poId: po?.id ?? null, supplierId, warehouseId, status: "draft", lines,
    createdBy: ctx.actor.id, createdAt: nowIso(ctx), submittedAt: null, decidedBy: null, decidedAt: null, decisionNote: "", note: input.note ?? "",
  };
  ctx.db.receipts.push(receipt);
  audit(ctx, "receipt.create", receipt.no, po ? `Lập phiếu nhập theo ${po.no}` : "Lập phiếu nhập không qua đơn mua");
  return receipt;
}

function validateForSubmit(ctx: Ctx, r: Receipt): void {
  let any = false;
  for (const l of r.lines) {
    const qty = receivedIntoStock(l);
    if (qty > 0) any = true;
    const p = productOf(ctx, l.productId);
    if (qty > 0 && p.trackExpiry) {
      if (!l.lotNo) throw new DomainError(`${p.sku}: nhập số lô.`);
      if (!l.expiry) throw new DomainError(`${p.sku}: nhập hạn dùng.`);
      if (l.expiry < today(ctx)) throw new DomainError(`${p.sku}: hạn dùng đã qua, không nhận vào kho được. Ghi vào cột từ chối.`);
    }
    if (l.rejected > 0 && !l.rejectReason) throw new DomainError(`${p.sku}: nhập lý do từ chối.`);
  }
  if (!any) throw new DomainError("Phiếu chưa có hàng nhận vào kho.");
}

export function submitReceipt(ctx: Ctx, id: string): Receipt {
  assertCan(ctx, "receipt.create");
  const r = mustFind(ctx.db.receipts, id, "phiếu nhập");
  if (r.status !== "draft") throw new DomainError("Chỉ phiếu nháp mới gửi duyệt được.", "conflict");
  validateForSubmit(ctx, r);
  r.status = "pending_approval";
  r.submittedAt = nowIso(ctx);
  audit(ctx, "receipt.submit", r.no, "Gửi duyệt phiếu nhập");
  return r;
}

function postReceipt(ctx: Ctx, r: Receipt): void {
  for (const l of r.lines) {
    const qty = receivedIntoStock(l);
    if (qty <= 0) continue;
    const p = productOf(ctx, l.productId);
    let lot: Lot | undefined = ctx.db.lots.find(
      (x) => x.productId === l.productId && x.warehouseId === r.warehouseId && x.locationCode === l.locationCode &&
        x.lotNo === (l.lotNo || "-") && x.expiry === (p.trackExpiry ? l.expiry : null),
    );
    if (lot) {
      lot.onHand += qty;
    } else {
      lot = {
        id: newId("lot"), productId: l.productId, lotNo: l.lotNo || "-", warehouseId: r.warehouseId, locationCode: l.locationCode,
        expiry: p.trackExpiry ? l.expiry : null, onHand: qty, reserved: 0, qualityHold: false, receivedAt: nowIso(ctx),
      };
      ctx.db.lots.push(lot);
    }
    addMovement(ctx, { type: "receipt", lot, qty, refNo: r.no });
  }
  if (r.poId) {
    const po = mustFind(ctx.db.purchaseOrders, r.poId, "đơn mua");
    for (const l of r.lines) {
      const poLine = po.lines.find((x) => x.productId === l.productId);
      if (poLine) poLine.receivedQty += receivedIntoStock(l);
    }
    po.status = po.lines.every((x) => x.receivedQty >= x.qty) ? "complete" : "partial";
  }
}

/** Duyệt phiếu và ghi tồn. Người duyệt phải khác người lập. */
export function approveReceipt(ctx: Ctx, id: string): Receipt {
  assertCan(ctx, "receipt.approve");
  const r = mustFind(ctx.db.receipts, id, "phiếu nhập");
  if (r.status !== "pending_approval") throw new DomainError("Phiếu này không ở trạng thái chờ duyệt.", "conflict");
  if (r.createdBy === ctx.actor.id) throw new DomainError("Người lập phiếu không được tự duyệt phiếu của mình.", "forbidden");
  postReceipt(ctx, r);
  r.status = "posted";
  r.decidedBy = ctx.actor.id;
  r.decidedAt = nowIso(ctx);
  audit(ctx, "receipt.approve", r.no, "Duyệt phiếu nhập, tồn kho đã tăng");
  return r;
}

export function rejectReceipt(ctx: Ctx, id: string, note: string): Receipt {
  assertCan(ctx, "receipt.approve");
  const r = mustFind(ctx.db.receipts, id, "phiếu nhập");
  if (r.status !== "pending_approval") throw new DomainError("Phiếu này không ở trạng thái chờ duyệt.", "conflict");
  if (!note.trim()) throw new DomainError("Nhập lý do trả lại để người lập biết cần sửa gì.");
  r.status = "rejected";
  r.decidedBy = ctx.actor.id;
  r.decidedAt = nowIso(ctx);
  r.decisionNote = note.trim();
  audit(ctx, "receipt.reject", r.no, `Trả lại phiếu: ${note.trim()}`);
  return r;
}
