import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Empty, LifeBar, Notice, PageHeader } from "@/components/ui/page";
import { availableQty } from "@/domain/rules";
import { fmtNum, fmtTime } from "@/lib/format";
import { can } from "@/domain/permissions";
import { requireUser } from "@/server/auth/current-user";
import { inventoryRows } from "@/server/queries/inventory";
import { snapshot } from "@/server/queries/shared";

const PAGE_SIZE = 50;

export const metadata: Metadata = { title: "Tồn kho theo lô" };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; wh?: string; page?: string }> }) {
  const user = await requireUser();
  const { q = "", filter = "all", wh = "", page = "1" } = await searchParams;
  const s = await snapshot();
  const warn = s.db.company.policy.expiryWarnDays;
  const all = inventoryRows(s, { q, filter, wh });
  const pageNo = Math.max(1, Math.floor(Number(page) || 1));
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const cur = Math.min(pageNo, pages);
  const rows = all.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const inTransit = s.db.whTransfers.filter((t) => t.status === "in_transit");
  const href = (o: Record<string, string>) => `/app/inventory?${new URLSearchParams({ q, filter, wh, ...o }).toString()}`;
  return (
    <>
      <PageHeader title="Tồn kho theo lô" subtitle={`${all.length} lô · Cập nhật lúc ${fmtTime(s.now.toISOString())}`}
        actions={<>
          <a className="ws-btn" data-variant="secondary" href={`/api/export/inventory?${new URLSearchParams({ q, filter, wh }).toString()}`}>Xuất Excel</a>
          <Link className="ws-btn" data-variant="secondary" href="/app/inventory/counts">Kiểm kê</Link>
          {can(user.role, "stock.transfer") ? <Link className="ws-btn" data-variant="secondary" href="/app/transfers/new">Chuyển kho</Link> : null}
          {can(user.role, "stock.import") ? <Link className="ws-btn" data-variant="secondary" href="/app/inventory/import">Nhập tồn đầu</Link> : null}
        </>} />
      <form className="toolbar" role="search" action="/app/inventory">
        <input type="hidden" name="filter" value={filter} />
        <label style={{ flex: "1 1 260px", maxWidth: 340 }}><span className="sr-only">Tìm SKU, tên, lô, vị trí</span><input className="input" name="q" defaultValue={q} placeholder="Tìm SKU, tên, lô, vị trí" /></label>
        <select className="sel-native" name="wh" defaultValue={wh} aria-label="Kho">
          <option value="">Tất cả kho</option>
          {s.db.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <button className="ws-btn" data-variant="secondary" type="submit">Lọc</button>
        {([["all", "Tất cả"], ["expiring", `Hết hạn trong ${warn} ngày`], ["expired", "Đã hết hạn"], ["hold", "Tạm giữ chất lượng"]] as const).map(([k, label]) => (
          <Link key={k} className="chip" aria-pressed={filter === k} href={href({ filter: k })}>{label}</Link>
        ))}
      </form>
      {inTransit.length > 0 ? (
        <Notice tone="info">Chưa tính trong bảng: {inTransit.map((t) => `${t.lines.reduce((n, l) => n + l.qty, 0).toLocaleString("vi-VN")} đơn vị đang vận chuyển sang ${s.warehouseName(t.toWarehouseId)} (${t.no})`).join("; ")}. {inTransit.length === 1 ? <Link className="link" href={`/app/transfers/${inTransit[0]!.id}`}>Xem phiếu</Link> : <Link className="link" href="/app/transfers?f=in_transit">Xem các phiếu</Link>}</Notice>
      ) : null}
      {all.length === 0 ? <Empty title="Không có lô nào khớp bộ lọc.">Thử bỏ bớt bộ lọc.</Empty> : (
        <div className="ws-table-wrap">
          <table className="ws-table" data-density="standard">
            <thead><tr><th>SKU</th><th>Tên sản phẩm</th><th>Lô</th><th>Vị trí</th><th aria-sort="ascending">Hạn dùng, gần nhất trước ↑</th><th className="num">Tồn</th><th className="num">Giữ</th><th className="num">Khả dụng</th><th>ĐVT</th></tr></thead>
            <tbody>
              {rows.map(({ l, p, e }) => (
                <tr key={l.id}>
                  <td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link></td>
                  <td className="ws-trunc" style={{ maxWidth: 240 }} title={p.name}>{p.name} {l.qualityHold ? <Badge tone="warning">Tạm giữ chất lượng</Badge> : null}</td>
                  <td><Link className="link" href={`/app/inventory/${l.id}`}>{l.lotNo}</Link></td>
                  <td title={s.warehouseName(l.warehouseId)}>{s.db.warehouses.find((w) => w.id === l.warehouseId)?.code} · {l.locationCode}</td>
                  <td><LifeBar label={e.label} tone={e.tone} percent={e.percent} sub={l.expiry ? l.expiry.split("-").reverse().join("/") : undefined} /></td>
                  <td className="num">{fmtNum(l.onHand)}</td><td className="num">{fmtNum(l.reserved)}</td>
                  <td className="num">{e.tone === "expired" ? <Badge tone="danger">Khóa</Badge> : fmtNum(availableQty(l, s.today))}</td>
                  <td>{p.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="toolbar" style={{ justifyContent: "space-between" }}>
        <p className="ws-muted" style={{ margin: 0 }}>Hiển thị {all.length === 0 ? 0 : (cur - 1) * PAGE_SIZE + 1} đến {Math.min(cur * PAGE_SIZE, all.length)} trong {fmtNum(all.length)} lô. Hàng đã hết hạn không tính vào khả dụng.</p>
        {pages > 1 ? <div className="toolbar">
          {cur > 1 ? <Link className="ws-btn" data-variant="secondary" href={href({ page: String(cur - 1) })}>Trang trước</Link> : null}
          {cur < pages ? <Link className="ws-btn" data-variant="secondary" href={href({ page: String(cur + 1) })}>Trang sau</Link> : null}
        </div> : null}
      </div>
    </>
  );
}
