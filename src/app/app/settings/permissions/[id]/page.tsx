import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RoleForm } from "@/components/features/role-form";
import { DocHeader } from "@/components/ui/page";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Sửa vai trò" };

export default async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAccess("settings.manage");
  const { id } = await params;
  const s = await snapshot();
  const role = s.db.roles.find((r) => r.id === id);
  if (!role) notFound();
  const users = s.db.users.filter((u) => u.role === role.id).length;
  return (
    <>
      <DocHeader crumbs={[{ label: "Phân quyền", href: "/app/settings/permissions" }, { label: role.name }]} title={role.name} />
      <p className="ws-muted" style={{ margin: 0 }}>{users} người đang giữ vai trò này.</p>
      <RoleForm role={role} />
    </>
  );
}
