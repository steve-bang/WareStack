"use client";

import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { disposeLotAction, holdLotAction } from "@/server/actions/catalog";

export function DisposeForm({ lotId, max }: { lotId: string; max: number }) {
  return (
    <ActionForm action={disposeLotAction.bind(null, lotId)} resetOnSuccess>
      <Field label={`Số lượng hủy (tối đa ${max})`}><input className="input" name="qty" type="number" min={1} max={max} required /></Field>
      <Field label="Lý do hủy"><input className="input" name="reason" placeholder="Hết hạn, hỏng, rò rỉ…" required /></Field>
      <div><SubmitButton variant="danger">Hủy hàng</SubmitButton></div>
    </ActionForm>
  );
}

export function HoldForm({ lotId, hold }: { lotId: string; hold: boolean }) {
  return (
    <ActionForm action={holdLotAction.bind(null, lotId, !hold)}>
      {!hold ? <Field label="Lý do tạm giữ"><input className="input" name="reason" placeholder="Chờ QC kiểm tra…" required /></Field> : null}
      <div><SubmitButton variant="secondary">{hold ? "Bỏ tạm giữ" : "Tạm giữ chất lượng"}</SubmitButton></div>
    </ActionForm>
  );
}
