import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Empty, PageHeader, Tabs } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { poTotal } from "@/domain/rules";
import { fmtDate, fmtVnd } from "@/lib/format";
import { PO_STATUS, RECEIPT_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Nhập kho" };

export default async function ReceivingPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab = "po" } = await searchParams;
  const s = await snapshot();
  const pos = [...s.db.purchaseOrders].sort((a, b) => b.no.localeCompare(a.no));
  const receipts = [...s.db.receipts].sort((a, b) => b.no.localeCompare(a.no));
  const showCost = can(user.role, "cost.view");
  return (
    <>
      <PageHeader title="Nhập kho" subtitle={`Đơn trên ${fmtVnd(s.db.company.policy.poThreshold)} cần giám đốc duyệt trước khi gửi nhà cung cấp.`}
        actions={<>
          {can(user.role, "receipt.create") ? <LinkButton variant="secondary" href="/app/receiving/receipts/new">Nhập không qua đơn mua</LinkButton> : null}
          {can(user.role, "po.create") ? <LinkButton href="/app/receiving/po/new">Tạo đơn mua</LinkButton> : null}
        </>} />
      <Tabs items={[
        { label: `Đơn mua (${pos.length})`, href: "/app/receiving?tab=po", active: tab === "po" },
        { label: `Phiếu nhập (${receipts.length})`, href: "/app/receiving?tab=receipts", active: tab === "receipts" },
      ]} />
      {tab === "receipts" ? (
        receipts.length === 0 ? <Empty title="Chưa có phiếu nhập.">Phiếu nhập sinh ra khi bạn nhận hàng theo đơn mua.</Empty> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Số phiếu</th><th>Nhà cung cấp</th><th>Đơn mua</th><th>Người lập</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>{receipts.map((r) => {
              const st = RECEIPT_STATUS[r.status];
              return (<tr key={r.id}><td><Link className="link" href={`/app/receiving/receipts/${r.id}`}>{r.no}</Link></td><td>{s.supplierName(r.supplierId)}</td>
                <td>{r.poId ? s.db.purchaseOrders.find((p) => p.id === r.poId)?.no : "Không qua đơn mua"}</td><td>{s.userName(r.createdBy)}</td>
                <td><Badge tone={st.tone}>{st.label}</Badge></td><td><span className="row-act"><Link href={`/app/receiving/receipts/${r.id}`}>Mở</Link></span></td></tr>);
            })}</tbody></table></div>
        )
      ) : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Số đơn</th><th>Nhà cung cấp</th><th>Giao dự kiến</th>{showCost ? <th className="num">Giá trị</th> : null}<th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{pos.map((p) => {
            const st = PO_STATUS[p.status];
            const late = p.expectedDate && p.expectedDate < s.today && (p.status === "sent" || p.status === "partial");
            return (<tr key={p.id}><td><Link className="link" href={`/app/receiving/po/${p.id}`}>{p.no}</Link></td><td>{s.supplierName(p.supplierId)}</td>
              <td>{fmtDate(p.expectedDate)} {late ? <Badge tone="danger">Quá hạn</Badge> : null}</td>
              {showCost ? <td className="num">{fmtVnd(poTotal(p.lines))}</td> : null}
              <td><Badge tone={st.tone}>{st.label}</Badge></td>
              <td>{(p.status === "sent" || p.status === "partial") && can(user.role, "receipt.create") ? <Link className="link" href={`/app/receiving/receipts/new?po=${p.id}`}>Nhận hàng</Link> : <Link className="link" href={`/app/receiving/po/${p.id}`}>Mở</Link>}</td></tr>);
          })}</tbody></table></div>
      )}
    </>
  );
}
