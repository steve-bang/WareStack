import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Empty, PageHeader, Tabs } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtNum } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot, stockByProduct } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Danh mục: Sản phẩm" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; status?: string }> }) {
  const user = await requireUser();
  const { q = "", cat = "", status = "all" } = await searchParams;
  const s = await snapshot();
  const stock = stockByProduct(s);
  const term = q.trim().toLowerCase();
  const rows = s.db.products
    .map((p) => ({ p, st: stock.get(p.id)! }))
    .filter(({ p }) => (!term || `${p.sku} ${p.name} ${p.barcode}`.toLowerCase().includes(term)) && (!cat || p.categoryId === cat))
    .filter(({ p, st }) => status === "all" || (status === "active" && p.status === "active") || (status === "low" && p.status === "active" && st.available < p.minStock && st.onHand > 0) || (status === "stopped" && p.status === "stopped"))
    .sort((a, b) => a.p.sku.localeCompare(b.p.sku));
  const count = (f: (p: (typeof s.db.products)[number], st: ReturnType<typeof stock.get>) => boolean) => s.db.products.filter((p) => f(p, stock.get(p.id))).length;
  const chips = [
    ["all", `Tất cả (${s.db.products.length})`],
    ["active", `Đang bán (${count((p) => p.status === "active")})`],
    ["low", `Sắp hết hàng (${count((p, st) => p.status === "active" && !!st && st.available < p.minStock && st.onHand > 0)})`],
    ["stopped", `Ngừng kinh doanh (${count((p) => p.status === "stopped")})`],
  ] as const;
  const href = (o: Record<string, string>) => `/app/products?${new URLSearchParams({ q, cat, status, ...o }).toString()}`;
  return (
    <>
      <PageHeader
        title="Danh mục"
        subtitle={`${s.db.products.length} sản phẩm. Tồn là tổng các kho, theo đơn vị chính của sản phẩm.`}
        actions={can(user.role, "catalog.manage") ? <LinkButton href="/app/products/new">Thêm sản phẩm</LinkButton> : null}
      />
      <Tabs items={[{ label: `Sản phẩm (${s.db.products.length})`, href: "/app/products", active: true }]} />
      <form className="toolbar" role="search" action="/app/products">
        <input type="hidden" name="status" value={status} />
        <label style={{ flex: "1 1 260px", maxWidth: 340 }}>
          <span className="sr-only">Tìm theo SKU, tên, mã vạch</span>
          <input className="input" name="q" defaultValue={q} placeholder="Tìm theo SKU, tên, mã vạch" />
        </label>
        <select className="sel-native" name="cat" defaultValue={cat} aria-label="Nhóm hàng">
          <option value="">Tất cả nhóm hàng</option>
          {s.db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="ws-btn" data-variant="secondary" type="submit">Lọc</button>
        {chips.map(([k, label]) => <Link key={k} className="chip" aria-pressed={status === k} href={href({ status: k })}>{label}</Link>)}
      </form>
      {rows.length === 0 ? (
        <Empty title="Không có sản phẩm khớp bộ lọc.">Thử xóa bớt bộ lọc hoặc tìm bằng từ khác.</Empty>
      ) : (
        <div className="ws-table-wrap">
          <table className="ws-table" data-density="standard">
            <thead><tr><th>SKU</th><th>Tên sản phẩm</th><th>Nhóm</th><th>Đơn vị</th><th className="num">Tồn</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {rows.map(({ p, st }) => {
                const low = p.status === "active" && st.available < p.minStock && st.onHand > 0;
                return (
                  <tr key={p.id}>
                    <td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link></td>
                    <td className="ws-trunc" title={p.name}>{p.name}</td>
                    <td>{s.db.categories.find((c) => c.id === p.categoryId)?.name}</td>
                    <td>{p.subUnit ? `${p.unit} = ${p.perUnit} ${p.subUnit}` : p.unit}</td>
                    <td className="num">
                      <span className="stk" data-low={low ? "" : undefined} title={`Mức tối thiểu ${fmtNum(p.minStock)} ${p.unit}`}>
                        <b>{fmtNum(st.onHand)}</b>
                        <i style={{ ["--p" as string]: `${Math.min(100, Math.round((st.available / Math.max(1, p.minStock * 2)) * 100))}%` }} />
                      </span>{" "}
                      <span className="ws-muted">{p.unit.toLowerCase()}</span>
                    </td>
                    <td>{p.status === "stopped" ? <Badge tone="neutral">Ngừng kinh doanh</Badge> : low ? <Badge tone="warning">Sắp hết hàng</Badge> : <Badge tone="success">Đang bán</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="pager"><span>Hiển thị {rows.length} / {s.db.products.length} sản phẩm.</span></div>
    </>
  );
}
