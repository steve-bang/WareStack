import type { Metadata } from "next";
import { PolicyForm } from "@/components/features/policy-form";
import { PageHeader } from "@/components/ui/page";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Chính sách duyệt" };

export default async function ApprovalPage() {
  await requirePageAccess("settings.manage");
  const s = await snapshot();
  return (
    <>
      <PageHeader title="Chính sách duyệt" subtitle="Ngưỡng duyệt đơn mua, duyệt phiếu nhập và cảnh báo hạn dùng." />
      <PolicyForm policy={s.db.company.policy} />
    </>
  );
}
