import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Notice, PageHeader } from "@/components/ui/page";
import { BASE_ROLES, ROLE_LABEL, ROLE_PERMISSIONS } from "@/domain/permissions";
import { PERMISSION_GROUPS } from "@/lib/permission-groups";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phân quyền" };

export default async function PermissionsPage() {
  await requirePageAccess("settings.manage");
  const s = await snapshot();
  const cols = [
    ...BASE_ROLES.map((r) => ({ id: r as string, label: ROLE_LABEL[r], has: (p: string) => (ROLE_PERMISSIONS[r] as ReadonlySet<string>).has(p), custom: false })),
    ...s.db.roles.map((r) => ({ id: r.id as string, label: r.name, has: (p: string) => r.permissions.includes(p), custom: true })),
  ];
  return (
    <>
      <PageHeader title="Phân quyền" subtitle="Quyền của từng vai trò. Quyền không có sẽ ẩn hẳn khỏi giao diện của người dùng đó."
        actions={<Link className="ws-btn" href="/app/settings/permissions/new">Tạo vai trò</Link>} />
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Quyền</th>{cols.map((c) => <th key={c.id} style={{ textAlign: "center" }}>{c.custom ? <Link className="link" href={`/app/settings/permissions/${c.id}`}>{c.label}</Link> : c.label}</th>)}</tr></thead>
        <tbody>{PERMISSION_GROUPS.map((g) => (
          <Fragment key={g.title}>
            <tr><th colSpan={cols.length + 1} style={{ background: "var(--surface-300)" }}>{g.title}</th></tr>
            {g.items.map(([p, label]) => (
              <tr key={p}><td>{label}</td>{cols.map((c) => { const yes = c.has(p); return <td key={c.id} style={{ textAlign: "center" }} className={yes ? "perm-yes" : "perm-no"}><span aria-hidden="true">{yes ? "✓" : "–"}</span><span className="sr-only">{yes ? "Có quyền" : "Không có quyền"}</span></td>; })}</tr>
            ))}
          </Fragment>
        ))}</tbody></table></div>
      <Notice tone="info">5 vai trò mặc định cố định. Cần quyền khác thì tạo vai trò riêng (bấm tên vai trò trong bảng để sửa), rồi gán cho người dùng ở mục Người dùng.</Notice>
    </>
  );
}
