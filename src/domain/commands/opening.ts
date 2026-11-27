import { DomainError } from "../errors";
import { parseOpeningCsv } from "../import-opening";
import { addMovement, assertCan, audit, newId, nowIso, type Ctx } from "./context";

export interface ImportSummary {
  lots: number;
  units: number;
}

/**
 * Nhập tồn đầu từ CSV. Tất cả hoặc không gì cả: có dòng lỗi thì không nhập dòng nào.
 * Không cộng vào lô đã có: tồn đầu chỉ dùng cho lô mới, tránh nhập trùng làm tồn tăng gấp đôi.
 */
export function importOpeningStock(ctx: Ctx, csv: string): ImportSummary {
  assertCan(ctx, "stock.import");
  const parsed = parseOpeningCsv(csv);
  const errors = [...parsed.errors];
  const seen = new Set<string>();
  const planned: { productId: string; warehouseId: string; row: (typeof parsed.rows)[number] }[] = [];
  for (const row of parsed.rows) {
    const product = ctx.db.products.find((p) => p.sku.toLowerCase() === row.sku.toLowerCase());
    const wh = ctx.db.warehouses.find((w) => w.code.toUpperCase() === row.warehouseCode);
    if (!product) { errors.push(`Dòng ${row.line}: không có sản phẩm mã ${row.sku}. Tạo sản phẩm trước.`); continue; }
    if (!wh) { errors.push(`Dòng ${row.line}: không có kho mã ${row.warehouseCode}.`); continue; }
    if (product.trackExpiry && !row.expiry) { errors.push(`Dòng ${row.line}: ${product.sku} quản lý theo hạn dùng, cần nhập hạn dùng.`); continue; }
    const key = [product.id, row.lotNo, row.expiry, wh.id, row.location].join("|");
    if (seen.has(key)) { errors.push(`Dòng ${row.line}: lô ${row.lotNo} bị trùng trong tệp.`); continue; }
    seen.add(key);
    if (ctx.db.lots.some((l) => l.productId === product.id && l.lotNo === row.lotNo && l.warehouseId === wh.id && l.locationCode === row.location)) {
      errors.push(`Dòng ${row.line}: lô ${row.lotNo} của ${product.sku} đã có ở ${wh.code}/${row.location}. Tồn đầu chỉ dùng cho lô mới.`); continue;
    }
    planned.push({ productId: product.id, warehouseId: wh.id, row });
  }
  if (errors.length > 0) {
    const shown = errors.slice(0, 8).join("\n");
    throw new DomainError(`Chưa nhập dòng nào vì có ${errors.length} lỗi:\n${shown}${errors.length > 8 ? `\n… và ${errors.length - 8} lỗi nữa.` : ""}`);
  }
  let units = 0;
  for (const p of planned) {
    const lot = {
      id: newId("lot"), productId: p.productId, lotNo: p.row.lotNo, warehouseId: p.warehouseId, locationCode: p.row.location,
      expiry: p.row.expiry, onHand: p.row.qty, reserved: 0, qualityHold: false, receivedAt: nowIso(ctx),
    };
    ctx.db.lots.push(lot);
    addMovement(ctx, { type: "opening", lot, qty: lot.onHand, refNo: "TON-DAU" });
    units += p.row.qty;
  }
  audit(ctx, "stock.import", "TON-DAU", `Nhập tồn đầu ${planned.length} lô, ${units} đơn vị`);
  return { lots: planned.length, units };
}
