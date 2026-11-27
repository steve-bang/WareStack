"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { confirmDeliveryAction, createTripAction, failDeliveryAction, scanPackageAction, tripStepAction } from "@/server/actions/trips";

export interface TripIssue { id: string; no: string; customer: string; due: string; packages: number }

export function CreateTripForm({ warehouseId, warehouseName, issues }: { warehouseId: string; warehouseName: string; issues: TripIssue[] }) {
  return (
    <ActionForm action={createTripAction}>
      <input type="hidden" name="warehouseId" value={warehouseId} />
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="ws-muted">Phiếu đã đóng gói ở {warehouseName}</legend>
        <div className="stack" style={{ gap: 8, marginTop: 8 }}>
          {issues.map((i) => <label key={i.id} className="row-gap"><input type="checkbox" name="issueId" value={i.id} defaultChecked /><span><b>{i.no}</b> · {i.customer} · giao {i.due} · {i.packages} kiện</span></label>)}
        </div>
      </fieldset>
      <div className="row-gap">
        <Field label="Tài xế"><input className="input" name="driver" required placeholder="Họ tên tài xế" /></Field>
        <Field label="Biển số xe"><input className="input" name="vehicle" placeholder="51C-123.45" /></Field>
      </div>
      <div><SubmitButton pendingLabel="Đang tạo…">Tạo chuyến giao</SubmitButton></div>
    </ActionForm>
  );
}

/** Ô quét kiện: máy quét cầm tay gõ mã rồi Enter, ô tự xóa và giữ con trỏ để quét kiện tiếp theo. */
export function ScanBox({ tripId }: { tripId: string }) {
  return (
    <ActionForm action={scanPackageAction.bind(null, tripId)} resetOnSuccess>
      <div className="row-gap">
        <label style={{ flex: "1 1 240px" }}><span className="sr-only">Mã kiện</span>
          <input className="input" name="code" autoFocus autoComplete="off" required placeholder="Quét hoặc nhập mã kiện, ví dụ K-0412-1" style={{ minHeight: 48, fontSize: 18 }} /></label>
        <SubmitButton pendingLabel="Đang kiểm…">Quét kiện</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function TripActions({ id, loading, canDepart }: { id: string; loading: boolean; canDepart: boolean }) {
  if (!loading) return null;
  return (
    <>
      <QuickAction variant="ghost" confirm="Hủy chuyến này? Các phiếu quay lại danh sách chờ giao." action={tripStepAction.bind(null, id, "cancel")}>Hủy chuyến</QuickAction>
      {canDepart ? <QuickAction confirm="Xác nhận xe rời kho?" action={tripStepAction.bind(null, id, "depart")}>Xác nhận xe rời kho</QuickAction> : null}
    </>
  );
}

export function StopActions({ tripId, issueId }: { tripId: string; issueId: string }) {
  return (
    <div className="stack" style={{ minWidth: 260 }}>
      <ActionForm action={confirmDeliveryAction.bind(null, tripId, issueId)}>
        <input className="input" name="receiver" required placeholder="Người nhận hàng" aria-label="Người nhận hàng" />
        <div><SubmitButton pendingLabel="Đang xác nhận…">Xác nhận đã giao</SubmitButton></div>
      </ActionForm>
      <details>
        <summary className="link" style={{ cursor: "pointer" }}>Giao không thành</summary>
        <ActionForm action={failDeliveryAction.bind(null, tripId, issueId)}>
          <input className="input" name="reason" required placeholder="Lý do: khách vắng, từ chối nhận…" aria-label="Lý do giao không thành" />
          <div><SubmitButton variant="secondary">Ghi giao không thành</SubmitButton></div>
        </ActionForm>
      </details>
    </div>
  );
}
