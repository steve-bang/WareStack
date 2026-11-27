"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { cancelWhTransferAction, closeWhTransferAction, createWhTransferAction, receiveWhTransferAction, sendWhTransferAction } from "@/server/actions/wh-transfer";

export interface TransferLotRow { lotId: string; sku: string; name: string; lotNo: string; expiry: string; location: string; free: number; unit: string }

export function CreateWhTransferForm({ from, warehouses, rows }: { from: string; warehouses: { id: string; name: string }[]; rows: TransferLotRow[] }) {
  const dests = warehouses.filter((w) => w.id !== from);
  return (
    <ActionForm action={createWhTransferAction}>
      <input type="hidden" name="from" value={from} />
      <div className="row2">
        <Field label="Kho nhận"><select className="sel-native" name="to" required defaultValue={dests[0]?.id}>{dests.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
        <Field label="Dự kiến đến" hint="Không bắt buộc."><input className="input" type="date" name="expectedAt" /></Field>
      </div>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>SKU</th><th>Sản phẩm</th><th>Lô</th><th>Hạn dùng</th><th>Vị trí</th><th className="num">Chuyển được</th><th className="num">Số lượng chuyển</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.lotId}><td>{r.sku}</td><td className="ws-trunc" style={{ maxWidth: 220 }} title={r.name}>{r.name}</td><td>{r.lotNo}</td><td>{r.expiry}</td><td>{r.location}</td>
            <td className="num">{r.free.toLocaleString("vi-VN")} {r.unit}</td>
            <td className="num"><input className="input" style={{ width: 96, textAlign: "right" }} type="number" min={0} max={r.free} name={`qty_${r.lotId}`} defaultValue={0} aria-label={`Số lượng chuyển ${r.sku} lô ${r.lotNo}`} /></td></tr>
        ))}</tbody></table></div>
      <Field label="Ghi chú"><input className="input" name="note" placeholder="Bổ sung hàng cho kho Long An…" /></Field>
      <div><SubmitButton pendingLabel="Đang lập phiếu…">Lập phiếu chuyển kho</SubmitButton></div>
    </ActionForm>
  );
}

export function SendWhTransferForm({ id }: { id: string }) {
  return (
    <ActionForm action={sendWhTransferAction.bind(null, id)}>
      <div className="row2">
        <Field label="Biển số xe hoặc đơn vị vận chuyển"><input className="input" name="vehicle" required placeholder="61C-123.45" /></Field>
        <Field label="Tài xế"><input className="input" name="driver" placeholder="Họ tên tài xế" /></Field>
      </div>
      <div><SubmitButton pendingLabel="Đang xác nhận…">Xe rời kho, trừ tồn kho gửi</SubmitButton></div>
    </ActionForm>
  );
}

export function CancelWhTransferButton({ id }: { id: string }) {
  return <QuickAction variant="secondary" confirm="Hủy phiếu chuyển kho này? Phần hàng giữ chỗ sẽ được trả lại." action={cancelWhTransferAction.bind(null, id)}>Hủy phiếu</QuickAction>;
}

export interface ReceiveRow { lotId: string; name: string; lotNo: string; expiry: string; qty: number; unit: string }

export function ReceiveWhTransferForm({ id, rows }: { id: string; rows: ReceiveRow[] }) {
  return (
    <ActionForm action={receiveWhTransferAction.bind(null, id)}>
      <p className="ws-muted" style={{ margin: 0 }}>Nhập vào kho = Nhận được trừ hỏng, từ chối. Nhận thiếu hoặc có hàng hỏng thì phiếu sang &ldquo;Nhận lệch&rdquo; để xử lý.</p>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm · Lô</th><th>Hạn dùng</th><th className="num">Chuyển đi</th><th className="num">Nhận được</th><th className="num">Hỏng, từ chối</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.lotId}><td><strong>{r.name}</strong><div className="ws-muted">{r.lotNo}</div></td><td>{r.expiry}</td><td className="num">{r.qty.toLocaleString("vi-VN")} {r.unit}</td>
            <td className="num"><input className="input" style={{ width: 88, textAlign: "right" }} type="number" min={0} max={r.qty} name={`recv_${r.lotId}`} placeholder="Nhập" required aria-label={`Nhận được ${r.name}`} /></td>
            <td className="num"><input className="input" style={{ width: 88, textAlign: "right" }} type="number" min={0} max={r.qty} name={`rej_${r.lotId}`} defaultValue={0} aria-label={`Hỏng, từ chối ${r.name}`} /></td></tr>
        ))}</tbody></table></div>
      <div><SubmitButton pendingLabel="Đang xác nhận…">Xác nhận nhận hàng</SubmitButton></div>
    </ActionForm>
  );
}

export function CloseVarianceForm({ id }: { id: string }) {
  return (
    <ActionForm action={closeWhTransferAction.bind(null, id)}>
      <Field label="Nguyên nhân và hướng xử lý" hint="Ví dụ: xe giao thiếu 4 bao, đã báo nhà vận chuyển, ghi hao hụt trên đường."><input className="input" name="note" required /></Field>
      <div><SubmitButton>Chốt chênh lệch</SubmitButton></div>
    </ActionForm>
  );
}
