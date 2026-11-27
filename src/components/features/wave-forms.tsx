"use client";

import { useOptimistic, useTransition } from "react";
import { ActionForm, QuickAction, SubmitButton } from "@/components/ui/form";
import { cancelWaveAction, completeWaveAction, createWaveAction, pickLotAction } from "@/server/actions/waves";

export interface EligibleIssue { id: string; no: string; customer: string; due: string; late: boolean; lines: number }

export function CreateWaveForm({ warehouseId, warehouseName, issues }: { warehouseId: string; warehouseName: string; issues: EligibleIssue[] }) {
  return (
    <ActionForm action={createWaveAction}>
      <input type="hidden" name="warehouseId" value={warehouseId} />
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="ws-muted">Phiếu đang soạn ở {warehouseName}</legend>
        <div className="stack" style={{ gap: 8, marginTop: 8 }}>
          {issues.map((i) => (
            <label key={i.id} className="row-gap"><input type="checkbox" name="issueId" value={i.id} defaultChecked />
              <span><b>{i.no}</b> · {i.customer} · giao {i.due}{i.late ? " (trễ)" : ""} · {i.lines} dòng</span></label>
          ))}
        </div>
      </fieldset>
      <div><SubmitButton pendingLabel="Đang tạo…">Tạo đợt soạn</SubmitButton></div>
    </ActionForm>
  );
}

export interface PickRow { lotId: string; where: string; label: string; expiry: string; qty: number; unit: string; picked: boolean; forIssues: string }

export function PickList({ waveId, rows, editable }: { waveId: string; rows: PickRow[]; editable: boolean }) {
  const [view, setView] = useOptimistic(rows, (cur, a: { lotId: string; picked: boolean }) => cur.map((r) => (r.lotId === a.lotId ? { ...r, picked: a.picked } : r)));
  const [, start] = useTransition();
  const done = view.filter((r) => r.picked).length;
  return (
    <div className="stack">
      <p className="ws-muted" style={{ margin: 0 }} aria-live="polite">Đã lấy {done}/{view.length} lô</p>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Đã lấy</th><th>Vị trí</th><th>Sản phẩm và lô</th><th>Hạn dùng</th><th className="num">Số lượng</th><th>Cho phiếu</th></tr></thead>
        <tbody>{view.map((r) => (
          <tr key={r.lotId} style={r.picked ? { opacity: 0.6 } : undefined}>
            <td><input type="checkbox" style={{ width: 22, height: 22 }} checked={r.picked} disabled={!editable} aria-label={`Đã lấy ${r.label}`}
              onChange={(e) => start(async () => { setView({ lotId: r.lotId, picked: e.target.checked }); await pickLotAction(waveId, r.lotId, e.target.checked); })} /></td>
            <td><b>{r.where}</b></td><td className="ws-trunc" style={{ maxWidth: 280 }} title={r.label}>{r.label}</td><td>{r.expiry}</td>
            <td className="num"><b>{r.qty.toLocaleString("vi-VN")}</b> {r.unit}</td><td className="ws-muted">{r.forIssues}</td>
          </tr>
        ))}</tbody></table></div>
    </div>
  );
}

export function WaveActions({ id }: { id: string }) {
  return (
    <>
      <QuickAction variant="ghost" confirm="Hủy đợt soạn này? Các phiếu quay lại danh sách chờ soạn." action={cancelWaveAction.bind(null, id)}>Hủy đợt</QuickAction>
      <QuickAction action={completeWaveAction.bind(null, id)}>Hoàn tất, đóng gói các phiếu</QuickAction>
    </>
  );
}
