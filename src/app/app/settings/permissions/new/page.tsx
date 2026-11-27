import type { Metadata } from "next";
import { RoleForm } from "@/components/features/role-form";
import { DocHeader } from "@/components/ui/page";
import { requirePageAccess } from "@/server/auth/current-user";

export const metadata: Metadata = { title: "Tạo vai trò" };

export default async function NewRolePage() {
  await requirePageAccess("settings.manage");
  return (
    <>
      <DocHeader crumbs={[{ label: "Phân quyền", href: "/app/settings/permissions" }, { label: "Tạo vai trò" }]} title="Tạo vai trò" />
      <RoleForm />
    </>
  );
}
