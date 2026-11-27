import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Empty, Notice, PageHeader } from "@/components/ui/page";
import { whTransferShortage } from "@/domain/commands/wh-transfer";
import { can } from "@/domain/permissions";
import type { WhTransferStatus } from "@/domain/types";
import { fmtDate, fmtNum } from "@/lib/format";
import { WH_TRANSFER_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Chuyển kho" };

const FILTERS: { key: string; label: string; match: (s: WhTransferStatus) => boolean }[] = [
  { key: "all", label: "Tất cả", match: () => true },
  { key: "packing", label: "Đang đóng hàng", match: (s) => s === "packing" },
  { key: "in_transit", label: "Đang vận chuyển", match: (s) => s === "in_transit" },
  { key: "variance", label: "Nhận lệch", match: (s) => s === "variance" },
  { key: "done", label: "Đã xong", match: (s) => s === "received" || s === "closed" },
];

export default async function TransfersPage({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const user = await requireUser();
  const { q = "", f = "all" } = await searchParams;
  const s = await snapshot();
  const all = [...s.db.whTransfers].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const term = q.trim().toLowerCase();
  const flt = FILTERS.find((x) => x.key === f) ?? FILTERS[0]!;
  const rows = all.filter((t) => flt.match(t.status) && (!term || `${t.no} ${s.warehouseName(t.fromWarehouseId)} ${s.warehouseName(t.toWarehouseId)}`.toLowerCase().includes(term)));
  const count = (k: string) => all.filter((t) => FILTERS.find((x) => x.key === k)!.match(t.status)).length;
  return (
    <>
      <PageHeader title="Chuyển kho" subtitle="Chuyển hàng giữa hai kho. Hàng rời kho gửi là tồn đang vận chuyển, vào tồn kho nhận sau khi nhận và cất hàng."
        actions={can(user.role, "stock.transfer") ? <Link className="ws-btn" href="/app/transfers/new">Tạo phiếu chuyển kho</Link> : null} />
      <form className="toolbar" role="search" action="/app/transfers">
        <input type="hidden" name="f" value={f} />
        <label style={{ flex: "1 1 260px", maxWidth: 340 }}><span className="sr-only">Tìm số phiếu hoặc kho</span><input className="input" name="q" defaultValue={q} placeholder="Tìm số phiếu hoặc kho" /></label>
        {FILTERS.map((x) => (
          <Link key={x.key} className="chip" aria-pressed={f === x.key} href={`/app/transfers?${new URLSearchParams({ q, f: x.key }).toString()}`}>{x.label}{x.key === "all" ? "" : ` (${count(x.key)})`}</Link>
        ))}
      </form>
      {rows.length === 0 ? <Empty title={all.length === 0 ? "Chưa có phiếu chuyển kho nào." : "Không có phiếu nào khớp bộ lọc."}>{all.length === 0 ? "Bấm Tạo phiếu chuyển kho để chuyển hàng sang kho khác." : "Thử bỏ bớt bộ lọc."}</Empty> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Số phiếu</th><th>Tuyến</th><th>Hàng</th><th>Dự kiến đến</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((t) => { const st = WH_TRANSFER_STATUS[t.status]; const sh = whTransferShortage(t); return (
            <tr key={t.id}><td><Link className="link" href={`/app/transfers/${t.id}`}>{t.no}</Link></td>
              <td>{s.warehouseName(t.fromWarehouseId)} → {s.warehouseName(t.toWarehouseId)}</td>
              <td>{t.lines.length} dòng · {fmtNum(t.lines.reduce((n, l) => n + l.qty, 0))} đơn vị</td>
              <td>{t.expectedAt ? fmtDate(t.expectedAt) : "—"}</td>
              <td><Badge tone={st.tone}>{st.label}{t.status === "variance" && sh.short > 0 ? `, thiếu ${fmtNum(sh.short)}` : ""}</Badge></td></tr>); })}</tbody></table></div>
      )}
      <Notice tone="info">Chuyển hàng giữa các vị trí trong cùng một kho thì dùng &ldquo;Chuyển vị trí&rdquo; ở trang chi tiết lô.</Notice>
      <p className="ws-muted" style={{ margin: 0 }}>Hiển thị {rows.length} trong {all.length} phiếu.</p>
    </>
  );
}
