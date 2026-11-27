"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { acknowledgeHandoverAction, createHandoverAction, markNotificationsSeenAction } from "@/server/actions/handover";

export function HandoverForm({ warehouses }: { warehouses: { id: string; name: string }[] }) {
  return (
    <ActionForm action={createHandoverAction} resetOnSuccess>
      <Field label="Kho"><select className="sel-native" name="warehouseId">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
      <Field label="Ghi chú cho ca sau" hint="Việc đang dở, đơn cần ưu tiên, hàng cần để ý. Số liệu kho được chụp tự động."><textarea className="input" name="note" rows={4} required maxLength={2000} style={{ height: "auto", paddingTop: 8 }} /></Field>
      <div><SubmitButton>Lưu bàn giao ca</SubmitButton></div>
    </ActionForm>
  );
}

export function AckButton({ id }: { id: string }) {
  return <QuickAction variant="secondary" action={acknowledgeHandoverAction.bind(null, id)}>Xác nhận đã nhận ca</QuickAction>;
}

export function MarkSeenButton() {
  return <QuickAction variant="secondary" action={markNotificationsSeenAction}>Đánh dấu đã đọc</QuickAction>;
}
