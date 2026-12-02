"use client";

import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { acknowledgeNoticeAction, closeRecallAction, createRecallAction, receiveRecalledAction } from "@/server/actions/recalls";

export function CreateRecallForm({ productId, lotNo }: { productId: string; lotNo: string }) {
  return (
    <ActionForm action={createRecallAction.bind(null, productId, lotNo)}>
      <Field label="Lý do thu hồi" hint="Ghi rõ để khách và cơ quan quản lý hiểu. Lô sẽ tạm giữ ngay, không xuất được nữa."><input className="input" name="reason" required placeholder="Ví dụ: nhà cung cấp báo sai nhiệt độ bảo quản" /></Field>
      <div><SubmitButton variant="danger" pendingLabel="Đang mở đợt…">Mở đợt thu hồi và tạm giữ lô</SubmitButton></div>
    </ActionForm>
  );
}

export function NoticeActions({ id, customerId, left, acknowledged }: { id: string; customerId: string; left: number; acknowledged: boolean }) {
  return (
    <div className="stack">
      {acknowledged ? null : (
        <ActionForm action={acknowledgeNoticeAction.bind(null, id, customerId)}>
          <input className="input" name="note" placeholder="Ghi chú (đã gọi lúc, người nghe máy)" aria-label="Ghi chú xác nhận" />
          <div><SubmitButton variant="secondary">Khách đã nhận thông báo</SubmitButton></div>
        </ActionForm>
      )}
      {left > 0 ? (
        <ActionForm action={receiveRecalledAction.bind(null, id, customerId)}>
          <input className="input" type="number" name="qty" min={1} max={left} required placeholder={`Số lượng nhận lại, tối đa ${left}`} aria-label="Số lượng nhận lại" />
          <div><SubmitButton variant="secondary">Nhận lại vào khu biệt trữ</SubmitButton></div>
        </ActionForm>
      ) : null}
    </div>
  );
}

export function CloseRecallForm({ id }: { id: string }) {
  return (
    <ActionForm action={closeRecallAction.bind(null, id)}>
      <Field label="Kết quả xử lý" hint="Ví dụ: đã trả nhà cung cấp 150 thùng, đã hủy 126 thùng có biên bản."><input className="input" name="note" required /></Field>
      <div><SubmitButton>Đóng đợt thu hồi</SubmitButton></div>
    </ActionForm>
  );
}
