import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { QuickAction } from "@/components/ui/form";
import { LinkButton } from "@/components/ui/button";
import { Card, DocHeader, LifeBar } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { availableQty, expiryInfo } from "@/domain/rules";
import { fmtDateTime, fmtNum, fmtVnd } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { toggleProductAction } from "@/server/actions/catalog";
import { snapshot, stockByProduct } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Chi tiết sản phẩm" };

const MOVE_LABEL = { receipt: "Nhập kho", issue: "Xuất kho", dispose: "Hủy hàng", adjust: "Điều chỉnh", opening: "Tồn đầu", transfer_in: "Chuyển đến", transfer_out: "Chuyển đi", return: "Khách trả" } as const;

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const p = s.db.products.find((x) => x.id === id);
  if (!p) notFound();
  const st = stockByProduct(s).get(p.id)!;
  const lots = s.db.lots.filter((l) => l.productId === p.id && l.onHand > 0).sort((a, b) => (a.expiry ?? "9").localeCompare(b.expiry ?? "9"));
  const moves = s.db.movements.filter((m) => m.productId === p.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const warn = s.db.company.policy.expiryWarnDays;
  const manage = can(user.role, "catalog.manage");
  return (
    <>
      <DocHeader
        crumbs={[{ label: "Danh mục", href: "/app/products" }, { label: p.sku }]}
        title={p.name}
        status={p.status === "stopped" ? <Badge tone="neutral">Ngừng kinh doanh</Badge> : <Badge tone="success">Đang bán</Badge>}
        actions={manage ? (
          <>
            <LinkButton variant="secondary" href={`/app/products/${p.id}/edit`}>Sửa</LinkButton>
            <QuickAction variant="secondary" action={toggleProductAction.bind(null, p.id, p.status === "active" ? "stopped" : "active")} confirm={p.status === "active" ? "Ngừng kinh doanh sản phẩm này?" : undefined}>
              {p.status === "active" ? "Ngừng kinh doanh" : "Bán lại"}
            </QuickAction>
          </>
        ) : null}
      />
      <dl className="doc-sum">
        <div><dt>SKU</dt><dd>{p.sku}</dd></div>
        <div><dt>Tồn kho</dt><dd className="big">{fmtNum(st.onHand)} <span className="ws-muted" style={{ fontSize: 14 }}>{p.unit.toLowerCase()}</span></dd></div>
        <div><dt>Khả dụng</dt><dd className="big">{fmtNum(st.available)}</dd></div>
        <div><dt>Đang giữ cho đơn xuất</dt><dd className="big">{fmtNum(st.reserved)}</dd></div>
        <div><dt>Mức tối thiểu</dt><dd className="big">{fmtNum(p.minStock)}</dd></div>
        {can(user.role, "cost.view") ? <div><dt>Giá vốn</dt><dd className="big">{fmtVnd(p.cost)}</dd></div> : null}
      </dl>
      <Card title="Tồn theo lô" sub="Lô hết hạn sớm nhất xếp đầu và được lấy trước khi xuất.">
        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead><tr><th>Lô</th><th>Kho</th><th>Vị trí</th><th>Hạn dùng</th><th className="num">Tồn</th><th className="num">Giữ</th><th className="num">Khả dụng</th></tr></thead>
            <tbody>
              {lots.length === 0 ? <tr><td colSpan={7}>Chưa có tồn.</td></tr> : lots.map((l) => {
                const e = expiryInfo(l.expiry, s.today, warn);
                return (
                  <tr key={l.id}>
                    <td><Link className="link" href={`/app/inventory/${l.id}`}>{l.lotNo}</Link> {l.qualityHold ? <Badge tone="warning">Tạm giữ</Badge> : null}</td>
                    <td>{s.warehouseName(l.warehouseId)}</td><td>{l.locationCode}</td>
                    <td><LifeBar label={e.label} tone={e.tone} percent={e.percent} sub={l.expiry ? l.expiry.split("-").reverse().join("/") : undefined} /></td>
                    <td className="num">{fmtNum(l.onHand)}</td><td className="num">{fmtNum(l.reserved)}</td><td className="num">{fmtNum(availableQty(l, s.today))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Thẻ kho" sub="12 bút toán gần nhất. Mọi thay đổi tồn đều có bút toán.">
        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead><tr><th>Lúc</th><th>Loại</th><th>Chứng từ</th><th className="num">Số lượng</th><th>Người làm</th></tr></thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id}><td>{fmtDateTime(m.at)}</td><td>{MOVE_LABEL[m.type]}</td><td>{m.refNo}</td><td className="num">{m.qty > 0 ? "+" : ""}{fmtNum(m.qty)}</td><td>{s.userName(m.userId)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
