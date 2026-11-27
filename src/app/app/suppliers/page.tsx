import type { Metadata } from "next";
import { PartnerForm } from "@/components/features/partner-form";
import { Card, PageHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Nhà cung cấp" };

export default async function SuppliersPage() {
  const user = await requireUser();
  const s = await snapshot();
  return (
    <>
      <PageHeader title="Nhà cung cấp" subtitle={`${s.db.suppliers.length} nhà cung cấp.`} />
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Tên</th><th>Người liên hệ</th><th>Điện thoại</th><th>Email</th><th className="num">Hạn thanh toán</th><th className="num">Đơn mua</th></tr></thead>
        <tbody>{s.db.suppliers.map((x) => (<tr key={x.id}><td><b>{x.name}</b></td><td>{x.contact}</td><td>{x.phone}</td><td>{x.email || "—"}</td><td className="num">{x.paymentTermDays} ngày</td><td className="num">{s.db.purchaseOrders.filter((p) => p.supplierId === x.id).length}</td></tr>))}</tbody></table></div>
      {can(user.role, "partner.manage") ? <Card title="Thêm nhà cung cấp"><PartnerForm kind="supplier" /></Card> : null}
    </>
  );
}
