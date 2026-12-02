import type { Metadata } from "next";
import Link from "next/link";
import { CreateRecallForm } from "@/components/features/recall-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Empty, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { findLotGroups, traceLot } from "@/domain/trace";
import { fmtDate, fmtNum } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Truy xuất lô" };

export default async function TracePage({ searchParams }: { searchParams: Promise<{ q?: string; p?: string; lot?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const s = await snapshot();
  const q = (sp.q ?? "").trim();
  const groups = sp.p && sp.lot ? [{ productId: sp.p, lotNo: sp.lot }] : findLotGroups(s.db, q);
  const single = groups.length === 1 ? groups[0]! : null;
  const t = single ? traceLot(s.db, single.productId, single.lotNo) : null;
  const open = single ? s.db.recalls.find((r) => r.status === "open" && r.productId === single.productId && r.lotNo === single.lotNo) : undefined;
  const p = single ? s.product(single.productId) : null;
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: "Truy xuất lô" }]} title="Truy xuất lô"
        actions={<Link className="ws-btn" data-variant="secondary" href="/app/inventory/recalls">Các đợt thu hồi</Link>} />
      <p className="ws-muted" style={{ margin: 0 }}>Nhập số lô, mã SKU hoặc tên sản phẩm để xem lô nhận từ ai, đang nằm đâu và đã giao cho khách nào.</p>
      <form className="toolbar" action="/app/inventory/trace" role="search">
        <input className="input" style={{ maxWidth: 420 }} name="q" defaultValue={q} placeholder="Số lô, SKU hoặc tên sản phẩm" aria-label="Tìm lô" autoFocus />
        <button className="ws-btn" type="submit">Truy xuất</button>
      </form>

      {!q && !single ? <Empty title="Chưa tìm lô nào.">Nhập số lô in trên tem hoặc chứng từ nhập.</Empty> : null}
      {q && groups.length === 0 ? <Empty title={`Không có lô nào khớp “${q}”.`}>Kiểm tra lại số lô trên tem, hoặc tìm theo SKU hoặc tên sản phẩm.</Empty> : null}
      {groups.length > 1 ? (
        <Card title={`${groups.length} lô khớp`} sub="Chọn một lô để xem hồ sơ truy xuất.">
          <ul className="exp-list">{groups.map((g) => { const pr = s.product(g.productId); return (
            <li key={`${g.productId}|${g.lotNo}`}><Link href={`/app/inventory/trace?p=${g.productId}&lot=${encodeURIComponent(g.lotNo)}`}>{pr.name}<small>{pr.sku} · lô {g.lotNo}</small></Link></li>); })}</ul>
        </Card>
      ) : null}

      {t && p ? (
        <>
          <div className="print-only"><b>{s.db.company.name}</b><br />Hồ sơ truy xuất lô {t.lotNo}, in ngày {fmtDate(s.today)}</div>
          <div className="toolbar"><a className="ws-btn" data-variant="secondary" href={`/api/export/trace?p=${t.productId}&lot=${encodeURIComponent(t.lotNo)}`}>Tải Excel (CSV)</a></div>
          {open ? <Notice tone="danger">Lô này đang có đợt thu hồi <Link className="link" href={`/app/inventory/recalls/${open.id}`}>{open.no}</Link>. Hàng trong kho đã tạm giữ, không xuất được.</Notice> : null}
          <dl className="doc-sum">
            <div><dt>Sản phẩm</dt><dd>{p.sku} {p.name}</dd></div>
            <div><dt>Số lô</dt><dd>{t.lotNo}</dd></div>
            <div><dt>Hạn dùng</dt><dd>{t.expiry ? fmtDate(t.expiry) : "Không theo hạn"}</dd></div>
            <div><dt>Tồn trong kho</dt><dd>{fmtNum(t.onHand)} {p.unit}</dd></div>
            <div><dt>Đã giao cho khách</dt><dd>{fmtNum(t.totalShipped)} {p.unit}</dd></div>
          </dl>
          <Card title="Nguồn gốc" sub="Nhà cung cấp và chứng từ nhập lô này">
            {t.receipts.length === 0 ? <p className="sub">{t.hasOpening ? "Lô nhập từ tồn đầu kỳ, không có phiếu nhập gốc." : "Không tìm thấy phiếu nhập đã duyệt."}</p> : (
              <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Phiếu nhập</th><th>Nhà cung cấp</th><th>Nhập lúc</th><th className="num">Số lượng</th></tr></thead>
                <tbody>{t.receipts.map(({ receipt, qty }) => (
                  <tr key={receipt.id}><td><Link className="link" href={`/app/receiving/receipts/${receipt.id}`}>{receipt.no}</Link></td><td>{s.supplierName(receipt.supplierId)}</td><td>{receipt.decidedAt ? fmtDate(receipt.decidedAt.slice(0, 10)) : "—"}</td><td className="num">{fmtNum(qty)} {p.unit}</td></tr>))}</tbody></table></div>
            )}
          </Card>
          <Card title="Đang ở kho" sub="Các vị trí còn hàng của lô">
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Kho</th><th>Vị trí</th><th className="num">Tồn</th><th>Trạng thái</th></tr></thead>
              <tbody>{t.lots.map((l) => (
                <tr key={l.id}><td>{s.warehouseName(l.warehouseId)}</td><td><Link className="link" href={`/app/inventory/${l.id}`}>{l.locationCode}</Link></td><td className="num">{fmtNum(l.onHand)}</td><td>{l.qualityHold ? <Badge tone="warning">Tạm giữ</Badge> : <Badge tone="success">Bán được</Badge>}</td></tr>))}</tbody></table></div>
          </Card>
          <Card title="Đã giao cho" sub="Theo phiếu xuất đã giao, trừ hàng khách đã trả">
            {t.customers.length === 0 ? <p className="sub">Lô này chưa giao cho khách nào.</p> : (
              <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Khách hàng</th><th>Phiếu xuất</th><th className="num">Đã giao</th><th className="num">Đã trả</th><th className="num">Khách còn giữ</th></tr></thead>
                <tbody>{t.customers.map((c) => (
                  <tr key={c.customerId}><td>{s.customerName(c.customerId)}</td>
                    <td>{c.issues.map((i, k) => <span key={i.id}>{k ? ", " : ""}<Link className="link" href={`/app/outbound/issues/${i.id}`}>{i.no}</Link></span>)}</td>
                    <td className="num">{fmtNum(c.shipped)}</td><td className="num">{fmtNum(c.returned)}</td><td className="num">{fmtNum(c.holding)}</td></tr>))}</tbody></table></div>
            )}
            {t.pendingIssues.length > 0 ? <p className="sub" style={{ marginTop: 12 }}>Đang giữ cho {t.pendingIssues.length} phiếu xuất chưa giao: {t.pendingIssues.map((x) => `${x.issue.no} (${fmtNum(x.qty)})`).join(", ")}. Các phiếu này không đóng gói hoặc giao được khi lô tạm giữ.</p> : null}
          </Card>
          <div className="print-only sign"><div>Người lập</div><div>Thủ kho</div><div>Giám đốc</div></div>
          {can(user.role, "recall.manage") && !open ? (
            <Card title="Thu hồi lô này" sub="Dùng khi nhà cung cấp, cơ quan quản lý hoặc kiểm tra chất lượng báo lô có vấn đề.">
              <CreateRecallForm productId={t.productId} lotNo={t.lotNo} />
            </Card>
          ) : null}
        </>
      ) : null}
    </>
  );
}
