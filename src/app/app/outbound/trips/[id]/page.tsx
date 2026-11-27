import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ScanBox, StopActions, TripActions } from "@/components/features/trip-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtDateTime } from "@/lib/format";
import { TRIP_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Chuyến giao hàng" };

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const t = s.db.trips.find((x) => x.id === id);
  if (!t) notFound();
  const st = TRIP_STATUS[t.status];
  const process = can(user.role, "issue.process");
  const total = t.stops.reduce((n, x) => n + x.packages.length, 0);
  const loaded = t.stops.reduce((n, x) => n + x.loaded.length, 0);
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Chuyến giao hàng", href: "/app/outbound/trips" }, { label: t.no }]} title={t.no} status={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={process ? <TripActions id={t.id} loading={t.status === "loading"} canDepart={loaded === total} /> : null} />
      <dl className="doc-sum">
        <div><dt>Kho</dt><dd>{s.warehouseName(t.warehouseId)}</dd></div>
        <div><dt>Tài xế</dt><dd>{t.driver}{t.vehicle ? ` · ${t.vehicle}` : ""}</dd></div>
        <div><dt>Tạo lúc</dt><dd>{fmtDateTime(t.createdAt)}, {s.userName(t.createdBy)}</dd></div>
        {t.departedAt ? <div><dt>Rời kho lúc</dt><dd>{fmtDateTime(t.departedAt)}</dd></div> : null}
        <div><dt>Kiện đã lên xe</dt><dd className="big">{loaded}/{total}</dd></div>
      </dl>
      {t.status === "loading" && process ? <Card title="Lên xe: quét từng kiện" sub="Kiện không thuộc chuyến này sẽ bị từ chối."><ScanBox tripId={t.id} /></Card> : null}
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Phiếu xuất</th><th>Khách hàng</th><th>Kiện</th><th>Kết quả</th>{t.status === "on_road" && process ? <th>Thao tác</th> : null}</tr></thead>
        <tbody>{t.stops.map((x) => { const is = s.db.issues.find((i) => i.id === x.issueId)!; return (
          <tr key={x.issueId}><td><Link className="link" href={`/app/outbound/issues/${is.id}`}>{is.no}</Link></td><td>{s.customerName(is.customerId)}</td>
            <td>{x.packages.map((c) => <span key={c} style={{ marginRight: 8, opacity: x.loaded.includes(c) ? 0.55 : 1, textDecoration: x.loaded.includes(c) ? "line-through" : "none" }}>{c}</span>)}</td>
            <td>{x.outcome === "delivered" ? <Badge tone="success">Đã giao, nhận: {x.receiver}</Badge> : x.outcome === "failed" ? <Badge tone="danger">Không thành: {x.failReason}</Badge> : <Badge tone="neutral">Chưa giao</Badge>}</td>
            {t.status === "on_road" && process ? <td>{x.outcome === "pending" ? <StopActions tripId={t.id} issueId={x.issueId} /> : null}</td> : null}</tr>); })}</tbody></table></div>
    </>
  );
}
