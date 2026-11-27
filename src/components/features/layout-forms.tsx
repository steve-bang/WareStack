"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { deleteRowSpecAction, saveRowSpecAction } from "@/server/actions/layout";

export interface SpecRow { id: string; row: string; shelves: number; levels: number; slotCapacity: number }

export function LayoutConfig({ warehouseId, specs }: { warehouseId: string; specs: SpecRow[] }) {
  return (
    <details>
      <summary className="ws-btn" data-variant="secondary" style={{ display: "inline-flex", cursor: "pointer" }}>Cấu hình cấu trúc</summary>
      <div className="stack" style={{ marginTop: 12 }}>
        <ActionForm action={saveRowSpecAction}>
          <input type="hidden" name="warehouseId" value={warehouseId} />
          <p className="ws-muted" style={{ margin: 0 }}>Nhập mã dãy đã có để sửa, mã mới để thêm. Sức chứa tính theo đơn vị tồn của một vị trí; thanh phần trăm trên sơ đồ lấy tồn chia cho số này.</p>
          <div className="row2">
            <Field label="Mã dãy"><input className="input" name="row" required placeholder="A2" pattern="[A-Za-z]+[0-9]+" /></Field>
            <Field label="Sức chứa mỗi vị trí"><input className="input" name="slotCapacity" type="number" min={1} defaultValue={450} required /></Field>
          </div>
          <div className="row2">
            <Field label="Số kệ"><input className="input" name="shelves" type="number" min={1} max={40} defaultValue={6} required /></Field>
            <Field label="Số tầng"><input className="input" name="levels" type="number" min={1} max={12} defaultValue={4} required /></Field>
          </div>
          <div><SubmitButton>Lưu dãy</SubmitButton></div>
        </ActionForm>
        {specs.length > 0 ? (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Dãy</th><th className="num">Kệ</th><th className="num">Tầng</th><th className="num">Sức chứa/vị trí</th><th /></tr></thead>
            <tbody>{specs.map((x) => <tr key={x.id}><td>{x.row}</td><td className="num">{x.shelves}</td><td className="num">{x.levels}</td><td className="num">{x.slotCapacity.toLocaleString("vi-VN")}</td>
              <td><QuickAction variant="ghost" confirm={`Xóa cấu hình dãy ${x.row}?`} action={deleteRowSpecAction.bind(null, x.id)}>Xóa</QuickAction></td></tr>)}</tbody></table></div>
        ) : null}
      </div>
    </details>
  );
}
