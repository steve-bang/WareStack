"use client";

import { LinesEditor, type LineRow, type ProductOption } from "./lines-editor";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { LinkButton } from "@/components/ui/button";
import { saveReceiptAction } from "@/server/actions/documents";

export function ReceiptForm({ receiptId, poId, suppliers, warehouses, products, initial, supplierId, warehouseId, note, fixed }: {
  receiptId: string | null; poId: string | null; suppliers: { id: string; name: string }[]; warehouses: { id: string; name: string }[];
  products: ProductOption[]; initial: LineRow[]; supplierId?: string; warehouseId?: string; note?: string; fixed: boolean;
}) {
  return (
    <ActionForm action={saveReceiptAction.bind(null, receiptId, poId)}>
      <section className="sect">
        <div><h2>Thông tin phiếu</h2><p>{poId ? "Nhận hàng theo đơn mua: nhà cung cấp và kho lấy từ đơn." : "Nhập không qua đơn mua: chọn nhà cung cấp và kho nhận."}</p></div>
        <div className="fields">
          <div className="row2">
            <Field label="Nhà cung cấp"><select className="sel-native" name="supplierId" defaultValue={supplierId ?? ""} disabled={!!poId || !!receiptId} required><option value="" disabled>Chọn nhà cung cấp</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Kho nhận"><select className="sel-native" name="warehouseId" defaultValue={warehouseId ?? warehouses[0]?.id} disabled={!!poId || !!receiptId}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          </div>
          {!poId && !receiptId ? null : <input type="hidden" name="supplierId" value={supplierId} />}
          <Field label="Ghi chú"><input className="input" name="note" defaultValue={note} /></Field>
        </div>
      </section>
      <section className="stack">
        <div><h2 style={{ margin: 0, font: "600 18px/26px var(--font-sans)" }}>Hàng nhận</h2><p className="ws-muted" style={{ margin: 0 }}>Nhận vào kho = Giao theo xe − Từ chối. Sản phẩm theo dõi hạn dùng bắt buộc nhập lô và hạn.</p></div>
        <LinesEditor mode="receipt" products={products} initial={initial} fixedProducts={fixed} />
      </section>
      <div className="row-gap" style={{ justifyContent: "flex-end" }}>
        <LinkButton variant="secondary" href="/app/receiving?tab=receipts">Hủy</LinkButton>
        <SubmitButton variant="secondary" name="intent" value="draft">Lưu nháp</SubmitButton>
        <SubmitButton name="intent" value="submit">Gửi duyệt</SubmitButton>
      </div>
    </ActionForm>
  );
}
