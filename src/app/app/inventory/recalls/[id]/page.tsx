import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CloseRecallForm, NoticeActions } from "@/components/features/recall-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Notice } from "@/components/ui/page";
import { recallProgress } from "@/domain/commands/recalls";
import { can } from "@/domain/permissions";
import { traceLot } from "@/domain/trace";
import { fmtDate, fmtDateTime, fmtNum } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Đợt thu hồi" };

export default async function RecallPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const r = s.db.recalls.find((x) => x.id === id);
  if (!r) notFound();
  const p = s.product(r.productId);
  const pr = recallProgress(r);
  const t = traceLot(s.db, r.productId, r.lotNo);
  const manage = can(user.role, "recall.manage") && r.status === "open";
  const inWarehouse = t?.onHand ?? 0;
  const log = s.db.audit.filter((a) => a.ref === r.no).sort((a, b) => b.at.localeCompare(a.at));
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: "Thu hồi", href: "/app/inventory/recalls" }, { label: r.no }]} title={`${r.no}: ${p.name}, lô ${r.lotNo}`}
        status={r.status === "open" ? <Badge tone="danger">Đang thu hồi</Badge> : <Badge tone="success">Đã đóng</Badge>}
        actions={<Link className="ws-btn" data-variant="secondary" href={`/app/inventory/trace?p=${r.productId}&lot=${encodeURIComponent(r.lotNo)}`}>Hồ sơ truy xuất</Link>} />
      <div className="print-only"><b>{s.db.company.name}</b><br />Biên bản thu hồi {r.no}, in ngày {fmtDate(s.today)}</div>
      <div className="toolbar"><a className="ws-btn" data-variant="secondary" href={`/api/export/recall?id=${r.id}`}>Tải Excel (CSV)</a></div>
      {r.status === "open" && pr.unacknowledged > 0 ? <Notice tone="danger">Còn {pr.unacknowledged} khách chưa xác nhận đã nhận thông báo. Liên hệ trực tiếp vì hàng có thể đang được bán.</Notice> : null}
      {r.status === "open" && t && t.pendingIssues.length > 0 ? <Notice>Có {t.pendingIssues.length} phiếu xuất chưa giao đang giữ hàng lô này ({t.pendingIssues.map((x) => x.issue.no).join(", ")}). Chúng không đóng gói hoặc giao được, hãy giữ hàng bù từ lô khác.</Notice> : null}
      <dl className="doc-sum">
        <div><dt>Lý do</dt><dd>{r.reason}</dd></div>
        <div><dt>Mở lúc</dt><dd>{fmtDateTime(r.createdAt)}, {s.userName(r.createdBy)}</dd></div>
        <div><dt>Đã giao ra thị trường</dt><dd>{fmtNum(pr.shipped)} {p.unit}</dd></div>
        <div><dt>Đã nhận lại</dt><dd>{fmtNum(pr.returned)} {p.unit}</dd></div>
        <div><dt>Chưa thu hồi từ khách</dt><dd>{fmtNum(pr.outstanding)} {p.unit}</dd></div>
        <div><dt>Còn trong kho (tạm giữ)</dt><dd>{fmtNum(inWarehouse)} {p.unit}</dd></div>
        {r.closedAt ? <div><dt>Đóng lúc</dt><dd>{fmtDateTime(r.closedAt)}, {s.userName(r.closedBy ?? "")}. {r.closeNote}</dd></div> : null}
      </dl>
      <Card title="Tiến độ theo khách hàng" sub="Mỗi khách cần xác nhận đã nhận thông báo và trả lại hàng còn giữ">
        {r.notices.length === 0 ? <p className="sub">Lô này chưa giao cho khách nào, chỉ cần xử lý hàng trong kho.</p> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Khách hàng</th><th>Phiếu xuất</th><th className="num">Khách giữ</th><th className="num">Đã trả</th><th>Xác nhận</th>{manage ? <th>Thao tác</th> : null}</tr></thead>
            <tbody>{r.notices.map((n) => { const left = n.delivered - n.returned; return (
              <tr key={n.customerId}><td>{s.customerName(n.customerId)}</td><td>{n.issueNos.join(", ")}</td><td className="num">{fmtNum(n.delivered)}</td><td className="num">{fmtNum(n.returned)}</td>
                <td>{n.acknowledgedAt ? <Badge tone="success">Đã xác nhận {fmtDateTime(n.acknowledgedAt)}</Badge> : <Badge tone="danger">Chưa liên lạc được</Badge>}{n.note ? <div className="ws-muted">{n.note}</div> : null}</td>
                {manage ? <td style={{ minWidth: 260 }}><NoticeActions id={r.id} customerId={n.customerId} left={left} acknowledged={Boolean(n.acknowledgedAt)} /></td> : null}</tr>); })}</tbody></table></div>
        )}
      </Card>
      {manage ? <Card title="Đóng đợt thu hồi" sub="Chỉ đóng được khi mọi khách đã xác nhận. Hàng vẫn tạm giữ, hủy hoặc trả nhà cung cấp ở từng lô."><CloseRecallForm id={r.id} /></Card> : null}
      <div className="print-only sign"><div>Người lập</div><div>Thủ kho</div><div>Giám đốc</div></div>
      <Card title="Nhật ký đợt thu hồi">
        <ul className="act">{log.map((a) => (<li key={a.id}><time>{fmtDateTime(a.at)}</time><span><b>{s.userName(a.userId)}</b> {a.detail}</span></li>))}</ul>
      </Card>
    </>
  );
}
