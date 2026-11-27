"use client";

import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { addCustomerAction, addSupplierAction } from "@/server/actions/catalog";

export function PartnerForm({ kind }: { kind: "supplier" | "customer" }) {
  const supplier = kind === "supplier";
  return (
    <ActionForm action={supplier ? addSupplierAction : addCustomerAction} resetOnSuccess>
      <div className="form-grid">
        <Field label={supplier ? "Tên nhà cung cấp" : "Tên khách hàng"}><input className="input" name="name" required /></Field>
        <Field label="Người liên hệ"><input className="input" name="contact" /></Field>
        <Field label="Số điện thoại"><input className="input" name="phone" inputMode="tel" /></Field>
        <Field label={supplier ? "Email" : "Địa chỉ giao hàng"}><input className="input" name="extra" /></Field>
      </div>
      <div><SubmitButton>{supplier ? "Thêm nhà cung cấp" : "Thêm khách hàng"}</SubmitButton></div>
    </ActionForm>
  );
}
