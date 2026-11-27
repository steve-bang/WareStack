"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { approveCountAction, cancelCountAction, importOpeningAction, saveCountAction, startCountAction, transferLotAction } from "@/server/actions/stock";

export function TransferForm({ lotId, max, warehouses, defaultWarehouse }: { lotId: string; max: number; warehouses: { id: string; name: string }[]; defaultWarehouse: string }) {
  return (
    <ActionForm action={transferLotAction.bind(null, lotId)} resetOnSuccess>
      <Field label="Kho đích"><select className="sel-native" name="toWarehouseId" defaultValue={defaultWarehouse}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
      <Field label="Vị trí đích" hint="Ví dụ A1-02-3. Để đổi vị trí trong cùng kho, giữ nguyên kho và đổi vị trí."><input className="input" name="toLocation" required /></Field>
      <Field label={`Số lượng (tối đa ${max})`}><input className="input" name="qty" type="number" min={1} max={max} required /></Field>
      <div><SubmitButton variant="secondary" pendingLabel="Đang chuyển…">Chuyển hàng</SubmitButton></div>
    </ActionForm>
  );
}

export function ImportForm() {
  return (
    <ActionForm action={importOpeningAction}>
      <Field label="Chọn tệp CSV" hint="Xuất từ Excel bằng Lưu thành CSV UTF-8."><input className="input" type="file" name="file" accept=".csv,.txt,text/csv" /></Field>
      <Field label="Hoặc dán từ Excel" hint="Bôi đen các ô trong Excel, sao chép rồi dán vào đây. Có hoặc không có dòng tiêu đề đều được."><textarea className="input" name="csv" rows={8} placeholder={"sku,so_lo,han_dung,so_luong,ma_kho,vi_tri\nSUA-1L,L2406A,12/03/2027,1040,BD,A1-02-3"} style={{ fontFamily: "var(--font-mono, monospace)" }} /></Field>
      <div><SubmitButton pendingLabel="Đang nhập…">Nhập tồn đầu</SubmitButton></div>
    </ActionForm>
  );
}

export function StartCountForm({ warehouses }: { warehouses: { id: string; name: string }[] }) {
  return (
    <ActionForm action={startCountAction}>
      <div className="row-gap">
        <select className="sel-native" name="warehouseId" aria-label="Kho cần kiểm">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <SubmitButton pendingLabel="Đang mở…">Mở phiếu kiểm kê</SubmitButton>
      </div>
    </ActionForm>
  );
}

export interface CountRow { lotId: string; label: string; location: string; expiry: string; expected: number; counted: number | null; unit: string }

export function CountSheet({ id, rows, editable }: { id: string; rows: CountRow[]; editable: boolean }) {
  return (
    <ActionForm action={saveCountAction.bind(null, id)}>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Vị trí</th><th>Sản phẩm và lô</th><th>Hạn dùng</th><th className="num">Hệ thống</th><th className="num">Đếm thực tế</th><th className="num">Lệch</th></tr></thead>
        <tbody>{rows.map((r) => {
          const diff = r.counted === null ? null : r.counted - r.expected;
          return (
            <tr key={r.lotId}>
              <td>{r.location}</td><td className="ws-trunc" style={{ maxWidth: 280 }} title={r.label}>{r.label}</td><td>{r.expiry}</td>
              <td className="num">{r.expected.toLocaleString("vi-VN")} {r.unit}</td>
              <td className="num">{editable
                ? <input className="input" style={{ width: 96, textAlign: "right" }} name={`c_${r.lotId}`} type="number" min={0} inputMode="numeric" defaultValue={r.counted ?? ""} aria-label={`Số đếm ${r.label}`} />
                : r.counted?.toLocaleString("vi-VN") ?? "—"}</td>
              <td className="num" style={{ color: diff ? "var(--danger-fg)" : undefined, fontWeight: diff ? 700 : 400 }}>{diff === null ? "—" : diff === 0 ? "0" : `${diff > 0 ? "+" : ""}${diff.toLocaleString("vi-VN")}`}</td>
            </tr>
          );
        })}</tbody></table></div>
      {editable ? (
        <div className="row-gap">
          <SubmitButton variant="secondary" name="intent" value="save">Lưu số đếm</SubmitButton>
          <SubmitButton name="intent" value="submit" pendingLabel="Đang gửi…">Gửi duyệt</SubmitButton>
        </div>
      ) : null}
    </ActionForm>
  );
}

export function CountDecision({ id, canApprove, canCancel }: { id: string; canApprove: boolean; canCancel: boolean }) {
  return (
    <>
      {canCancel ? <QuickAction variant="ghost" confirm="Hủy phiếu kiểm kê này?" action={cancelCountAction.bind(null, id)}>Hủy phiếu</QuickAction> : null}
      {canApprove ? <QuickAction confirm="Duyệt và điều chỉnh tồn kho theo số đếm?" action={approveCountAction.bind(null, id)}>Duyệt và điều chỉnh tồn</QuickAction> : null}
    </>
  );
}
