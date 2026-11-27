import type { Metadata } from "next";
import { AckButton, HandoverForm } from "@/components/features/handover-forms";
import { Badge } from "@/components/ui/badge";
import { Card, Empty, Kpi, PageHeader } from "@/components/ui/page";
import { handoverSnapshot } from "@/domain/commands/handover";
import { fmtDateTime } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot, workingWarehouse } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Bàn giao ca" };

const LABELS: [keyof ReturnType<typeof handoverSnapshot>, string][] = [["openIssues", "Phiếu xuất đang xử lý"], ["lateIssues", "Phiếu xuất trễ"], ["pendingApprovals", "Chứng từ chờ duyệt"], ["inTransit", "Chuyển kho đang chạy"], ["holds", "Lô tạm giữ"], ["expired", "Lô hết hạn"]];

export default async function HandoverPage() {
  const me = await requireUser();
  const s = await snapshot();
  const wh = await workingWarehouse(s);
  const list = [...s.db.handovers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30);
  const live = handoverSnapshot(s.db, wh.id, s.today);
  return (
    <>
      <PageHeader title="Bàn giao ca" subtitle="Người cuối ca ghi lại việc dở dang, người vào ca đọc và xác nhận. Mọi bàn giao được lưu để truy lại." />
      {live ? <Card title={`Tình hình hiện tại, ${wh.name}`} sub="Số liệu này được chụp lại vào phiếu khi bạn lưu bàn giao.">
        <div className="grid-kpi">{LABELS.map(([k, l]) => <Kpi key={k} label={l} value={live[k]} />)}</div>
      </Card> : null}
      <Card title="Lập bàn giao ca"><HandoverForm warehouses={[wh, ...s.db.warehouses.filter((w) => w.id !== wh.id)].map((w) => ({ id: w.id, name: w.name }))} /></Card>
      <Card title="Các lần bàn giao gần đây">
        {list.length === 0 ? <Empty title="Chưa có bàn giao ca nào." /> : (
          <div className="stack">{list.map((h) => (
            <div key={h.id} className="card" style={{ padding: 12 }}>
              <div className="row-gap" style={{ justifyContent: "space-between" }}>
                <strong>{h.no} · {s.warehouseName(h.warehouseId)}</strong>
                {h.ackAt ? <Badge tone="success">{s.userName(h.ackBy!)} đã nhận lúc {fmtDateTime(h.ackAt)}</Badge> : <Badge tone="warning">Chờ người nhận ca</Badge>}
              </div>
              <div className="ws-muted">{s.userName(h.fromUserId)} · {fmtDateTime(h.createdAt)}</div>
              <p style={{ whiteSpace: "pre-line", margin: "8px 0" }}>{h.note}</p>
              <div className="ws-muted">{LABELS.map(([k, l]) => `${l}: ${h.snapshot[k]}`).join(" · ")}</div>
              {!h.ackAt && h.fromUserId !== me.id ? <div style={{ marginTop: 8 }}><AckButton id={h.id} /></div> : null}
            </div>))}</div>
        )}
      </Card>
    </>
  );
}
