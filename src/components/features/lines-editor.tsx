"use client";

import { useMemo, useState } from "react";
import { fmtNum, fmtVnd } from "@/lib/format";

export interface ProductOption {
  id: string;
  sku: string;
  name: string;
  unit: string;
  trackExpiry: boolean;
  cost?: number;
}

type Mode = "po" | "so" | "receipt";

export interface LineRow {
  productId: string;
  qty?: number;
  unitCost?: number;
  ordered?: number;
  delivered?: number;
  rejected?: number;
  rejectReason?: string;
  lotNo?: string;
  expiry?: string;
  locationCode?: string;
}

/**
 * Bảng nhập dòng hàng dùng chung cho đơn mua, đơn bán và phiếu nhập.
 * Giữ danh sách ở state, gửi lên server dưới dạng JSON trong một ô ẩn.
 */
export function LinesEditor({
  mode, products, initial, fixedProducts = false, threshold, showCost = true,
}: {
  mode: Mode;
  products: ProductOption[];
  initial: LineRow[];
  /** Phiếu nhập theo đơn mua: không đổi sản phẩm, không thêm bớt dòng. */
  fixedProducts?: boolean;
  threshold?: number;
  showCost?: boolean;
}) {
  const blank: LineRow = mode === "receipt" ? { productId: "", delivered: 0, rejected: 0 } : mode === "po" ? { productId: "", qty: 1, unitCost: 0 } : { productId: "", qty: 1 };
  const [rows, setRows] = useState<LineRow[]>(initial.length ? initial : [blank]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const set = (i: number, patch: Partial<LineRow>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = rows.reduce((s, r) => s + (r.qty ?? 0) * (r.unitCost ?? 0), 0);
  const num = (v: string) => (v === "" ? 0 : Number(v));
  const payload = JSON.stringify(rows.filter((r) => r.productId).map((r) => ({ ...r, expiry: r.expiry || null })));

  return (
    <div className="stack">
      <input type="hidden" name="lines" value={payload} />
      <div className="ws-table-wrap">
        <table className="ws-table line-table">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              {mode === "receipt" ? (<><th className="num">Còn thiếu theo đơn</th><th className="num">Giao theo xe</th><th className="num">Từ chối</th><th>Lý do từ chối</th><th className="num">Nhận vào kho</th><th>Lô</th><th>Hạn dùng</th><th>Vị trí</th></>) : (<th className="num">Số lượng</th>)}
              {mode === "po" ? <><th className="num">Đơn giá (₫)</th><th className="num">Thành tiền</th></> : null}
              {!fixedProducts ? <th><span className="sr-only">Xóa dòng</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const p = byId.get(r.productId);
              return (
                <tr key={i}>
                  <td>
                    {fixedProducts ? <span><b>{p?.sku}</b> {p?.name}</span> : (
                      <select className="sel-native" aria-label={`Sản phẩm dòng ${i + 1}`} value={r.productId} style={{ maxWidth: 280 }}
                        onChange={(e) => set(i, { productId: e.target.value, unitCost: mode === "po" ? (byId.get(e.target.value)?.cost ?? 0) : r.unitCost })}>
                        <option value="">Chọn sản phẩm</option>
                        {products.map((o) => <option key={o.id} value={o.id}>{o.sku} · {o.name}</option>)}
                      </select>
                    )}
                  </td>
                  {mode === "receipt" ? (
                    <>
                      <td className="num">{fmtNum(r.ordered ?? 0)}</td>
                      <td className="num"><input className="input num" type="number" min={0} aria-label="Giao theo xe" value={r.delivered ?? 0} onChange={(e) => set(i, { delivered: num(e.target.value) })} /></td>
                      <td className="num"><input className="input num" type="number" min={0} aria-label="Từ chối" value={r.rejected ?? 0} onChange={(e) => set(i, { rejected: num(e.target.value) })} /></td>
                      <td><input className="input" aria-label="Lý do từ chối" disabled={!(r.rejected && r.rejected > 0)} value={r.rejectReason ?? ""} onChange={(e) => set(i, { rejectReason: e.target.value })} /></td>
                      <td className="num"><b>{fmtNum(Math.max(0, (r.delivered ?? 0) - (r.rejected ?? 0)))}</b></td>
                      <td><input className="input" aria-label="Số lô" disabled={p ? !p.trackExpiry : false} value={r.lotNo ?? ""} placeholder={p?.trackExpiry === false ? "Không cần" : "L2611A"} onChange={(e) => set(i, { lotNo: e.target.value })} /></td>
                      <td><input className="input" type="date" aria-label="Hạn dùng" disabled={p ? !p.trackExpiry : false} value={r.expiry ?? ""} onChange={(e) => set(i, { expiry: e.target.value })} /></td>
                      <td><input className="input" aria-label="Vị trí" value={r.locationCode ?? ""} placeholder="A1-02-1" onChange={(e) => set(i, { locationCode: e.target.value })} /></td>
                    </>
                  ) : (
                    <td className="num"><input className="input num" type="number" min={1} aria-label="Số lượng" value={r.qty ?? 1} onChange={(e) => set(i, { qty: num(e.target.value) })} /> <span className="ws-muted">{p?.unit.toLowerCase()}</span></td>
                  )}
                  {mode === "po" ? (
                    <>
                      <td className="num">{showCost ? <input className="input num" type="number" min={0} aria-label="Đơn giá" value={r.unitCost ?? 0} onChange={(e) => set(i, { unitCost: num(e.target.value) })} /> : "—"}</td>
                      <td className="num">{fmtVnd((r.qty ?? 0) * (r.unitCost ?? 0))}</td>
                    </>
                  ) : null}
                  {!fixedProducts ? <td><button type="button" className="ws-btn" data-variant="ghost" aria-label={`Xóa dòng ${i + 1}`} onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : x))}>Xóa</button></td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!fixedProducts ? <div><button type="button" className="ws-btn" data-variant="secondary" onClick={() => setRows((r) => [...r, { ...blank }])}>Thêm dòng</button></div> : null}
      {mode === "po" ? (
        <div className="totals">
          <span>Tổng giá trị</span><strong>{fmtVnd(total)}</strong>
          {threshold !== undefined ? <span className="ws-muted">{total > threshold ? `Vượt ngưỡng ${fmtVnd(threshold)}, cần giám đốc duyệt.` : `Dưới ngưỡng ${fmtVnd(threshold)}, tự duyệt.`}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
