"use client";

import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { savePolicyAction } from "@/server/actions/catalog";
import type { ApprovalPolicy } from "@/domain/types";

export function PolicyForm({ policy }: { policy: ApprovalPolicy }) {
  return (
    <ActionForm action={savePolicyAction}>
      <section className="sect">
        <div><h2>Duyệt đơn mua</h2><p>Áp dụng cho toàn công ty, không đặt riêng từng kho.</p></div>
        <div className="fields">
          <label className="row-gap"><input type="checkbox" name="poApprovalEnabled" defaultChecked={policy.poApprovalEnabled} /><span><b>Bật duyệt đơn mua</b><br /><span className="ws-muted">Đơn vượt ngưỡng cần giám đốc duyệt trước khi gửi nhà cung cấp.</span></span></label>
          <Field label="Ngưỡng duyệt (₫)" hint="Đơn có giá trị lớn hơn ngưỡng này cần giám đốc duyệt."><input className="input" name="poThreshold" type="number" min={0} step={1000000} defaultValue={policy.poThreshold} required /></Field>
        </div>
      </section>
      <section className="sect">
        <div><h2>Phiếu nhập và hạn dùng</h2><p>Người duyệt luôn phải khác người lập.</p></div>
        <div className="fields">
          <label className="row-gap"><input type="checkbox" name="receiptApprovalEnabled" defaultChecked={policy.receiptApprovalEnabled} /><span><b>Bật duyệt phiếu nhập</b><br /><span className="ws-muted">Tồn chỉ tăng sau khi quản lý kho duyệt.</span></span></label>
          <Field label="Cảnh báo lô sắp hết hạn trước (ngày)"><input className="input" name="expiryWarnDays" type="number" min={1} max={365} defaultValue={policy.expiryWarnDays} required /></Field>
        </div>
      </section>
      <div className="row-gap" style={{ justifyContent: "flex-end" }}><SubmitButton>Lưu chính sách</SubmitButton></div>
    </ActionForm>
  );
}
