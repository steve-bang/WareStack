import { DomainError } from "../errors";
import { addMovement, assertCan, audit, mustFind, newId, nextNo, productOf, type Ctx } from "./context";

export interface TransferInput {
  lotId: string;
  toWarehouseId: string;
  toLocation: string;
  qty: number;
}

/**
 * Chuyển hàng của một lô sang kho hoặc vị trí khác. Chuyển ngay, không qua bước duyệt.
 * Chỉ chuyển phần chưa giữ cho đơn xuất; lô tạm giữ chất lượng không được chuyển.
 * Gặp lô trùng (cùng sản phẩm, số lô, hạn, kho, vị trí) ở đích thì cộng dồn.
 */
export function transferStock(ctx: Ctx, input: TransferInput): { no: string } {
  assertCan(ctx, "stock.transfer");
  const lot = mustFind(ctx.db.lots, input.lotId, "lô hàng");
  const to = mustFind(ctx.db.warehouses, input.toWarehouseId, "kho đích");
  const toLocation = input.toLocation.trim().toUpperCase();
  if (!toLocation) throw new DomainError("Nhập vị trí đích, ví dụ A1-02-3.");
  if (!Number.isInteger(input.qty) || input.qty <= 0) throw new DomainError("Số lượng chuyển phải là số nguyên lớn hơn 0.");
  if (to.id === lot.warehouseId && toLocation === lot.locationCode.toUpperCase()) throw new DomainError("Kho và vị trí đích đang trùng với nơi hàng đang nằm.");
  if (lot.qualityHold) throw new DomainError("Lô đang tạm giữ chất lượng, bỏ tạm giữ trước khi chuyển.", "conflict");
  const free = lot.onHand - lot.reserved;
  if (input.qty > free) throw new DomainError(`Chỉ chuyển được tối đa ${free} (phần còn lại đang giữ cho đơn xuất).`, "conflict");

  const product = productOf(ctx, lot.productId);
  const no = nextNo(ctx, "CK");
  let dest = ctx.db.lots.find(
    (l) => l.id !== lot.id && l.productId === lot.productId && l.lotNo === lot.lotNo && l.expiry === lot.expiry && l.warehouseId === to.id && l.locationCode.toUpperCase() === toLocation && l.qualityHold === false,
  );
  if (!dest) {
    dest = { ...lot, id: newId("lot"), warehouseId: to.id, locationCode: toLocation, onHand: 0, reserved: 0, qualityHold: false };
    ctx.db.lots.push(dest);
  }
  lot.onHand -= input.qty;
  dest.onHand += input.qty;
  addMovement(ctx, { type: "transfer_out", lot, qty: -input.qty, refNo: no });
  addMovement(ctx, { type: "transfer_in", lot: dest, qty: input.qty, refNo: no });
  const from = mustFind(ctx.db.warehouses, lot.warehouseId, "kho");
  audit(ctx, "stock.transfer", no, `${product.sku} lô ${lot.lotNo}: ${input.qty} từ ${from.code}/${lot.locationCode} sang ${to.code}/${toLocation}`);
  return { no };
}
