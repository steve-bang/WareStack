"use client";

import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { rejectReceiptAction } from "@/server/actions/documents";

export function RejectForm({ id }: { id: string }) {
  return (
    <ActionForm action={rejectReceiptAction.bind(null, id)}>
      <Field label="Lý do trả lại" hint="Người lập sẽ thấy lý do này để sửa."><input className="input" name="note" required /></Field>
      <div><SubmitButton variant="secondary">Trả lại phiếu</SubmitButton></div>
    </ActionForm>
  );
}
