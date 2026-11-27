import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CompanyForm } from "@/components/features/settings-forms";
import { Card, PageHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Cài đặt công ty" };

export default async function SettingsPage() {
  const me = await requireUser();
  if (!can(me.role, "settings.manage")) redirect(can(me.role, "period.lock") ? "/app/settings/periods" : can(me.role, "audit.view") ? "/app/settings/audit" : "/app/settings/profile");
  const s = await snapshot();
  return (
    <>
      <PageHeader title="Công ty" subtitle="Thông tin chung và các thiết lập áp dụng cho mọi kho." />
      <Card title="Thông tin công ty"><CompanyForm name={s.db.company.name} /></Card>
      <Card title="Kho" sub={`${s.db.warehouses.length} kho đang dùng`}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{s.db.warehouses.map((w) => <li key={w.id}><b>{w.name}</b> · {w.address}</li>)}</ul>
        <p className="ws-muted" style={{ marginBottom: 0 }}>Xem sơ đồ vị trí từng kho ở mục Kho và vị trí.</p>
      </Card>
    </>
  );
}
