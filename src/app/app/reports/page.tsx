import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, Empty, LifeBar, Notice, PageHeader, Tabs } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { AGING_BUCKETS, agingReport, productivityReport, reportMonths, stockLedger } from "@/domain/reports";
import { expiryInfo } from "@/domain/rules";
import { fmtDateTime, fmtNum, fmtVnd } from "@/lib/format";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot, stockByProduct } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Báo cáo" };

const TABS = [
  { key: "ledger", label: "Nhập xuất tồn" },
  { key: "low", label: "Tồn thấp" },
  { key: "expiry", label: "Hạn dùng" },
  { key: "value", label: "Giá trị tồn" },
  { key: "aging", label: "Tuổi tồn" },
  { key: "loss", label: "Hao hụt và hủy" },
  { key: "productivity", label: "Năng suất" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const monthLabel = (k: string) => `Tháng ${k.slice(5)}/${k.slice(0, 4)}`;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ tab?: string; m?: string; wh?: string }> }) {
  const user = await requirePageAccess("report.view");
  const sp = await searchParams;
  const tab: TabKey = (TABS.find((t) => t.key === sp.tab)?.key ?? "ledger");
  const s = await snapshot();
  const showCost = can(user.role, "cost.view");
  const curMonth = s.today.slice(0, 7);
  const months = reportMonths(s.db, curMonth);
  const month = months.includes(sp.m ?? "") ? sp.m! : curMonth;
  const wh = s.db.warehouses.some((w) => w.id === sp.wh) ? sp.wh! : "";
  const tabs = <Tabs items={TABS.map((t) => ({ label: t.label, href: `/app/reports?tab=${t.key}`, active: t.key === tab }))} />;
  const warn = s.db.company.policy.expiryWarnDays;
  const stock = stockByProduct(s, wh || undefined);

  let body: React.ReactNode = null;
  let subtitle: string = "Số liệu tính trực tiếp từ biến động kho và chứng từ.";

  if (tab === "ledger") {
    const rows = stockLedger(s.db, month, wh || undefined).map((r) => ({ r, p: s.product(r.productId) })).sort((a, b) => a.p.sku.localeCompare(b.p.sku));
    const value = rows.reduce((t, { r, p }) => t + r.closing * p.cost, 0);
    const per = s.db.periods.find((x) => x.key === month);
    subtitle = `${wh ? s.warehouseName(wh) : "Tất cả kho"} · ${monthLabel(month)} · Cập nhật lúc ${fmtDateTime(s.now.toISOString())}`;
    body = (
      <>
        <form className="toolbar" action="/app/reports">
          <input type="hidden" name="tab" value="ledger" />
          <label className="sr-only" htmlFor="rp-m">Kỳ báo cáo</label>
          <select id="rp-m" className="sel-native" name="m" defaultValue={month}>{months.map((k) => <option key={k} value={k}>Kỳ: {monthLabel(k)}</option>)}</select>
          <label className="sr-only" htmlFor="rp-wh">Kho</label>
          <select id="rp-wh" className="sel-native" name="wh" defaultValue={wh}><option value="">Kho: Tất cả</option>{s.db.warehouses.map((w) => <option key={w.id} value={w.id}>Kho: {w.name}</option>)}</select>
          <button className="ws-btn" data-variant="secondary" type="submit">Xem báo cáo</button>
          {per?.status === "locked" ? <Badge tone="success">{monthLabel(month)} đã khóa kỳ</Badge> : <Badge tone="neutral">{monthLabel(month)} chưa khóa kỳ</Badge>}
        </form>
        {rows.length === 0 ? <Empty title="Kỳ này chưa có biến động kho." /> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>SKU</th><th>Tên sản phẩm</th><th>ĐVT</th><th className="num">Tồn đầu kỳ</th><th className="num">Nhập</th><th className="num">Xuất</th><th className="num">Tồn cuối kỳ</th>{showCost ? <><th className="num">Đơn giá vốn (₫)</th><th className="num">Giá trị tồn cuối (₫)</th></> : null}</tr></thead>
            <tbody>{rows.map(({ r, p }) => (
              <tr key={p.id}><td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link></td><td>{p.name}</td><td>{p.unit}</td>
                <td className="num">{fmtNum(r.opening)}</td><td className="num">{fmtNum(r.inQty)}</td><td className="num">{fmtNum(r.outQty)}</td><td className="num"><b>{fmtNum(r.closing)}</b></td>
                {showCost ? <><td className="num">{fmtNum(p.cost)}</td><td className="num">{fmtNum(Math.round(r.closing * p.cost))}</td></> : null}</tr>))}
              {showCost ? <tr><td colSpan={8}><b>Tổng giá trị tồn cuối kỳ</b></td><td className="num"><b>{fmtNum(Math.round(value))}</b></td></tr> : null}</tbody></table></div>
        )}
        <p className="ws-muted" style={{ margin: 0 }}>Tồn cuối kỳ bằng tồn đầu kỳ cộng nhập trừ xuất. Chuyển kho giữa hai kho tính là xuất của kho gửi và nhập của kho nhận. {showCost ? "" : "Chỉ người có quyền xem giá vốn thấy hai cột giá."}</p>
      </>
    );
  } else if (tab === "low") {
    const low = s.db.products.filter((p) => p.status === "active" && stock.get(p.id)!.available < p.minStock && stock.get(p.id)!.onHand > 0);
    body = (
      <Card title="Tồn dưới định mức" sub="Khả dụng thấp hơn mức tối thiểu của sản phẩm.">
        {low.length === 0 ? <Empty title="Không có sản phẩm nào dưới định mức." /> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm</th><th className="num">Khả dụng</th><th className="num">Tối thiểu</th><th className="num">Cần bù</th></tr></thead>
            <tbody>{low.map((p) => { const a = stock.get(p.id)!.available; return (<tr key={p.id}><td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link> {p.name}</td><td className="num">{fmtNum(a)}</td><td className="num">{fmtNum(p.minStock)}</td><td className="num"><Badge tone="warning">{fmtNum(p.minStock - a)}</Badge></td></tr>); })}</tbody></table></div>
        )}
      </Card>
    );
  } else if (tab === "expiry") {
    const expiring = s.db.lots.filter((l) => l.onHand > 0 && (!wh || l.warehouseId === wh)).map((l) => ({ l, p: s.product(l.productId), e: expiryInfo(l.expiry, s.today, warn) }))
      .filter(({ e }) => ["warn", "danger", "expired"].includes(e.tone)).sort((a, b) => (a.l.expiry ?? "").localeCompare(b.l.expiry ?? ""));
    body = (
      <Card title={`Lô hết hạn hoặc sắp hết hạn (${warn} ngày)`} sub="Lô đã hết hạn tự loại khỏi tồn khả dụng.">
        {expiring.length === 0 ? <Empty title="Không có lô nào sắp hết hạn." /> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm</th><th>Lô</th><th>Vị trí</th><th>Hạn dùng</th><th className="num">Tồn</th></tr></thead>
            <tbody>{expiring.map(({ l, p, e }) => (<tr key={l.id}><td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link> {p.name}</td><td><Link className="link" href={`/app/inventory/${l.id}`}>{l.lotNo}</Link></td><td>{l.locationCode}</td>
              <td><LifeBar label={e.label} tone={e.tone} percent={e.percent} /></td><td className="num">{fmtNum(l.onHand)} {p.unit.toLowerCase()}</td></tr>))}</tbody></table></div>
        )}
      </Card>
    );
  } else if (tab === "value") {
    if (!showCost) body = <Notice tone="info">Báo cáo giá trị tồn chỉ dành cho người có quyền xem giá vốn.</Notice>;
    else {
      const byCat = s.db.categories.map((c) => ({ c, value: s.db.lots.reduce((t, l) => { const p = s.product(l.productId); return p.categoryId === c.id && (!wh || l.warehouseId === wh) ? t + l.onHand * p.cost : t; }, 0) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
      const total = byCat.reduce((t, x) => t + x.value, 0);
      body = (
        <Card title="Giá trị tồn theo nhóm hàng" sub="Tồn × giá vốn bình quân.">
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Nhóm hàng</th><th className="num">Giá trị</th><th className="num">Tỷ trọng</th></tr></thead>
            <tbody>{byCat.map(({ c, value }) => (<tr key={c.id}><td>{c.name}</td><td className="num">{fmtVnd(Math.round(value))}</td><td className="num">{Math.round((value / total) * 100)}%</td></tr>))}
              <tr><td><b>Tổng</b></td><td className="num"><b>{fmtVnd(Math.round(total))}</b></td><td className="num">100%</td></tr></tbody></table></div>
        </Card>
      );
    }
  } else if (tab === "aging") {
    const rows = agingReport(s.db, s.today, wh || undefined);
    body = (
      <Card title="Tuổi tồn" sub="Số ngày từ lúc lô nhập kho đến hôm nay. Hàng nằm lâu cần đẩy bán hoặc kiểm tra chất lượng.">
        {rows.length === 0 ? <Empty title="Chưa có tồn." /> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm</th>{AGING_BUCKETS.map((b) => <th key={b.key} className="num">{b.label}</th>)}<th className="num">Tổng</th>{showCost ? <th className="num">Giá trị (₫)</th> : null}</tr></thead>
            <tbody>{rows.map((r) => { const p = s.product(r.productId); return (<tr key={r.productId}><td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link> {p.name}</td>{AGING_BUCKETS.map((b) => <td key={b.key} className="num">{r.qty[b.key] ? fmtNum(r.qty[b.key]) : "–"}</td>)}<td className="num"><b>{fmtNum(r.total)}</b></td>{showCost ? <td className="num">{fmtNum(Math.round(r.value))}</td> : null}</tr>); })}</tbody></table></div>
        )}
      </Card>
    );
  } else if (tab === "productivity") {
    const rows = productivityReport(s.db, month);
    body = (
      <>
        <form className="toolbar" action="/app/reports"><input type="hidden" name="tab" value="productivity" />
          <label className="sr-only" htmlFor="rp-m2">Kỳ báo cáo</label>
          <select id="rp-m2" className="sel-native" name="m" defaultValue={month}>{months.map((k) => <option key={k} value={k}>Kỳ: {monthLabel(k)}</option>)}</select>
          <button className="ws-btn" data-variant="secondary" type="submit">Xem báo cáo</button></form>
        <Card title={`Năng suất ${monthLabel(month).toLowerCase()}`} sub="Số lần ghi nhận biến động kho của từng người: nhập (gồm hàng khách trả), xuất, điều chỉnh và hủy, loại khác (chuyển kho, chuyển vị trí, tồn đầu).">
          {rows.length === 0 ? <Empty title="Kỳ này chưa có thao tác kho nào." /> : (
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Người thực hiện</th><th className="num">Nhập</th><th className="num">Xuất</th><th className="num">Điều chỉnh, hủy</th><th className="num">Khác</th><th className="num">Tổng</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.userId}><td>{s.userName(r.userId)}</td><td className="num">{fmtNum(r.receipt)}</td><td className="num">{fmtNum(r.issue)}</td><td className="num">{fmtNum(r.adjust)}</td><td className="num">{fmtNum(r.other)}</td><td className="num"><b>{fmtNum(r.total)}</b></td></tr>)}</tbody></table></div>
          )}
        </Card>
      </>
    );
  } else {
    const lots = new Map(s.db.lots.map((l) => [l.id, l]));
    const rows = s.db.movements.filter((m) => (m.type === "dispose" || (m.type === "adjust" && m.qty < 0)) && (!wh || lots.get(m.lotId)?.warehouseId === wh)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    const sum = rows.reduce((t, m) => t - m.qty * s.product(m.productId).cost, 0);
    body = (
      <Card title="Hao hụt và hủy" sub="Hàng hủy theo phiếu và điều chỉnh giảm sau kiểm kê, 100 dòng gần nhất.">
        {rows.length === 0 ? <Empty title="Chưa có hao hụt hoặc hàng hủy nào." /> : (
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Thời gian</th><th>Chứng từ</th><th>Loại</th><th>Sản phẩm · Lô</th><th className="num">Số lượng</th>{showCost ? <th className="num">Giá trị (₫)</th> : null}<th>Người lập</th></tr></thead>
            <tbody>{rows.map((m) => { const p = s.product(m.productId); return (<tr key={m.id}><td>{fmtDateTime(m.at)}</td><td>{m.refNo}</td><td>{m.type === "dispose" ? "Hủy hàng" : "Điều chỉnh giảm"}</td><td>{p.sku} {p.name} · {lots.get(m.lotId)?.lotNo}</td><td className="num">{fmtNum(-m.qty)}</td>{showCost ? <td className="num">{fmtNum(Math.round(-m.qty * p.cost))}</td> : null}<td>{s.userName(m.userId)}</td></tr>); })}
              {showCost ? <tr><td colSpan={5}><b>Tổng giá trị</b></td><td className="num"><b>{fmtNum(Math.round(sum))}</b></td><td /></tr> : null}</tbody></table></div>
        )}
      </Card>
    );
  }
  return (
    <>
      <PageHeader title={TABS.find((t) => t.key === tab)!.key === "ledger" ? "Báo cáo nhập xuất tồn" : `Báo cáo: ${TABS.find((t) => t.key === tab)!.label.toLowerCase()}`} subtitle={subtitle} />
      {tabs}
      {body}
    </>
  );
}
