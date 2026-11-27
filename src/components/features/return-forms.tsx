"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { approveReturnAction, createReturnAction, lockPeriodAction, reopenPeriodAction, rejectReturnAction } from "@/server/actions/returns";

export interface ReturnableRow { lotId: string; label: string; lotNo: string; max: number; unit: string }

export function ReturnForm({ issueId, rows }: { issueId: string; rows: ReturnableRow[] }) {
  return (
    <ActionForm action={createReturnAction.bind(null, issueId)}>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm và lô</th><th className="num">Trả được tối đa</th><th className="num">Số lượng trả</th><th>Tình trạng hàng</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.lotId}><td className="ws-trunc" style={{ maxWidth: 300 }} title={r.label}>{r.label}</td><td className="num">{r.max.toLocaleString("vi-VN")} {r.unit}</td>
            <td className="num"><input className="input" style={{ width: 96, textAlign: "right" }} type="number" min={0} max={r.max} name={`qty_${r.lotId}`} defaultValue={0} aria-label={`Số lượng trả ${r.label}`} /></td>
            <td><select className="sel-native" name={`cond_${r.lotId}`} aria-label={`Tình trạng ${r.label}`}><option value="good">Còn dùng được, nhập lại tồn</option><option value="damaged">Hỏng, móp: chuyển hàng tạm giữ</option></select></td></tr>
        ))}</tbody></table></div>
      <Field label="Lý do khách trả" hint="Không bắt buộc, nhưng giúp người duyệt hiểu nhanh."><input className="input" name="reason" placeholder="Móp thùng, giao nhầm, hết hạn…" /></Field>
      <div><SubmitButton pendingLabel="Đang gửi…">Gửi phiếu trả hàng chờ duyệt</SubmitButton></div>
    </ActionForm>
  );
}

export function ReturnDecision({ id }: { id: string }) {
  return (
    <div className="stack">
      <QuickAction confirm="Duyệt phiếu trả hàng và cập nhật tồn kho?" action={approveReturnAction.bind(null, id)}>Duyệt phiếu trả hàng</QuickAction>
      <ActionForm action={rejectReturnAction.bind(null, id)}>
        <Field label="Lý do từ chối"><input className="input" name="reason" required /></Field>
        <div><SubmitButton variant="secondary">Từ chối phiếu</SubmitButton></div>
      </ActionForm>
    </div>
  );
}

export function LockPeriodButton({ periodKey }: { periodKey: string }) {
  return <QuickAction confirm={`Khóa kỳ ${periodKey}? Sau khi khóa, không ghi thêm biến động kho trong kỳ này.`} action={lockPeriodAction.bind(null, periodKey)}>Khóa kỳ</QuickAction>;
}

export function ReopenPeriodForm({ periodKey }: { periodKey: string }) {
  return (
    <details>
      <summary className="link" style={{ cursor: "pointer" }}>Mở khóa</summary>
      <ActionForm action={reopenPeriodAction.bind(null, periodKey)}>
        <input className="input" name="reason" required placeholder="Lý do mở khóa (ghi vào nhật ký)" aria-label="Lý do mở khóa" />
        <div><SubmitButton variant="secondary">Mở khóa kỳ</SubmitButton></div>
      </ActionForm>
    </details>
  );
}
