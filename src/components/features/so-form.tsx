"use client";

import { LinesEditor, type ProductOption } from "./lines-editor";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { LinkButton } from "@/components/ui/button";
import { createSoAction } from "@/server/actions/documents";

export function SoForm({ customers, warehouses, products, defaultDue }: {
  customers: { id: string; name: string }[]; warehouses: { id: string; name: string }[]; products: ProductOption[]; defaultDue: string;
}) {
  return (
    <ActionForm action={createSoAction}>
      <section className="sect">
        <div><h2>Thông tin đơn bán</h2><p>Khi xác nhận, hệ thống sinh phiếu xuất và giữ hàng theo hạn dùng gần nhất.</p></div>
        <div className="fields">
          <div className="row2">
            <Field label="Khách hàng"><select className="sel-native" name="customerId" defaultValue="" required><option value="" disabled>Chọn khách hàng</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Kho xuất"><select className="sel-native" name="warehouseId" defaultValue={warehouses[0]?.id}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          </div>
          <Field label="Giao dự kiến"><input className="input" type="date" name="dueDate" defaultValue={defaultDue} required /></Field>
        </div>
      </section>
      <LinesEditor mode="so" products={products} initial={[]} />
      <div className="row-gap" style={{ justifyContent: "flex-end" }}>
        <LinkButton variant="secondary" href="/app/outbound">Hủy</LinkButton>
        <SubmitButton>Xác nhận và giữ hàng</SubmitButton>
      </div>
    </ActionForm>
  );
}
