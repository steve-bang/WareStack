"use client";

import { LinesEditor, type ProductOption } from "./lines-editor";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { LinkButton } from "@/components/ui/button";
import { createPoAction } from "@/server/actions/documents";

export function PoForm({ suppliers, warehouses, products, threshold, showCost }: {
  suppliers: { id: string; name: string }[]; warehouses: { id: string; name: string }[]; products: ProductOption[]; threshold: number; showCost: boolean;
}) {
  return (
    <ActionForm action={createPoAction}>
      <section className="sect">
        <div><h2>Thông tin đơn</h2><p>Đơn vượt ngưỡng duyệt sẽ tự chuyển cho giám đốc.</p></div>
        <div className="fields">
          <div className="row2">
            <Field label="Nhà cung cấp"><select className="sel-native" name="supplierId" defaultValue="" required><option value="" disabled>Chọn nhà cung cấp</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Kho nhận"><select className="sel-native" name="warehouseId" defaultValue={warehouses[0]?.id}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          </div>
          <Field label="Giao dự kiến"><input className="input" type="date" name="expectedDate" /></Field>
          <Field label="Ghi chú"><input className="input" name="note" /></Field>
        </div>
      </section>
      <LinesEditor mode="po" products={products} initial={[]} threshold={threshold} showCost={showCost} />
      <div className="row-gap" style={{ justifyContent: "flex-end" }}>
        <LinkButton variant="secondary" href="/app/receiving">Hủy</LinkButton>
        <SubmitButton>Tạo và gửi duyệt</SubmitButton>
      </div>
    </ActionForm>
  );
}
