import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CountDecision, CountSheet, type CountRow } from "@/components/features/stock-forms";
import { Badge } from "@/components/ui/badge";
import { DocHeader, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtDateTime } from "@/lib/format";
import { COUNT_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phiếu kiểm kê" };

export default async function CountPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const c = s.db.counts.find((x) => x.id === id);
  if (!c) notFound();
  const rows: CountRow[] = c.lines.map((l) => {
    const lot = s.db.lots.find((x) => x.id === l.lotId)!;
    const p = s.product(lot.productId);
    return { lotId: l.lotId, label: `${p.sku} ${p.name} · lô ${lot.lotNo}`, location: lot.locationCode, expiry: lot.expiry?.split("-").reverse().join("/") ?? "—", expected: l.expected, counted: l.counted, unit: p.unit };
  });
  const st = COUNT_STATUS[c.status];
  const editable = c.status === "counting" && can(user.role, "count.create");
  const mine = c.createdBy === user.id || c.submittedBy === user.id;
  const canApprove = c.status === "pending_approval" && can(user.role, "count.approve") && !mine;
  const diffs = c.lines.filter((l) => l.counted !== null && l.counted !== l.expected).length;
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: "Kiểm kê", href: "/app/inventory/counts" }, { label: c.no }]} title={c.no}
        status={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={<CountDecision id={c.id} canApprove={canApprove} canCancel={(c.status === "counting" || c.status === "pending_approval") && can(user.role, "count.create")} />}
        hint={c.status === "pending_approval" && mine ? "Bạn là người kiểm nên cần người khác duyệt." : undefined} />
      <dl className="doc-sum">
        <div><dt>Kho</dt><dd>{s.warehouseName(c.warehouseId)}</dd></div>
        <div><dt>Mở lúc</dt><dd>{fmtDateTime(c.createdAt)}, {s.userName(c.createdBy)}</dd></div>
        <div><dt>Lô lệch</dt><dd className="big">{diffs}</dd></div>
        {c.approvedBy ? <div><dt>Duyệt bởi</dt><dd>{s.userName(c.approvedBy)}, {fmtDateTime(c.approvedAt!)}</dd></div> : null}
      </dl>
      {c.status === "counting" ? <Notice tone="info">Nhập số đếm thực tế cho từng lô. Lô không còn hàng thì nhập 0. Số hệ thống được chụp lúc mở phiếu.</Notice> : null}
      <CountSheet id={c.id} rows={rows} editable={editable} />
    </>
  );
}
