import type { Metadata } from "next";
import { PartnerForm } from "@/components/features/partner-form";
import { Card, PageHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function CustomersPage() {
  const user = await requireUser();
  const s = await snapshot();
  return (
    <>
      <PageHeader title="Khách hàng" subtitle={`${s.db.customers.length} khách hàng.`} />
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Tên</th><th>Người liên hệ</th><th>Điện thoại</th><th>Địa chỉ giao hàng</th><th className="num">Phiếu xuất</th></tr></thead>
        <tbody>{s.db.customers.map((x) => (<tr key={x.id}><td><b>{x.name}</b></td><td>{x.contact}</td><td>{x.phone}</td><td className="ws-trunc" title={x.address}>{x.address || "—"}</td><td className="num">{s.db.issues.filter((i) => i.customerId === x.id).length}</td></tr>))}</tbody></table></div>
      {can(user.role, "partner.manage") ? <Card title="Thêm khách hàng"><PartnerForm kind="customer" /></Card> : null}
    </>
  );
}
