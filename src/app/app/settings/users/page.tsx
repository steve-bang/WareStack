import type { Metadata } from "next";
import Link from "next/link";
import { InviteUserForm, RoleSelect, type RoleOption } from "@/components/features/settings-forms";
import { UserActions } from "@/components/features/user-actions";
import { Badge } from "@/components/ui/badge";
import { Empty, PageHeader } from "@/components/ui/page";
import { BASE_ROLES, ROLE_LABEL, roleLabel } from "@/domain/permissions";
import type { Role } from "@/domain/types";
import { fmtAgo } from "@/lib/format";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Người dùng" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; st?: string }> }) {
  const me = await requirePageAccess("settings.manage");
  const { q = "", role = "", st = "all" } = await searchParams;
  const s = await snapshot();
  const roleOptions: RoleOption[] = [...BASE_ROLES.map((r) => ({ id: r as Role, label: ROLE_LABEL[r] })), ...s.db.roles.map((r) => ({ id: r.id, label: r.name }))];
  const all = s.db.users;
  const term = q.trim().toLowerCase();
  const rows = all.filter((u) => (!role || u.role === role) && (st === "all" || (st === "active" && u.active) || (st === "locked" && !u.active)) && (!term || `${u.name} ${u.email}`.toLowerCase().includes(term)));
  const active = all.filter((u) => u.active).length;
  const chip = (k: string, label: string) => <Link key={k} className="chip" aria-pressed={st === k} href={`/app/settings/users?${new URLSearchParams({ q, role, st: k }).toString()}`}>{label}</Link>;
  return (
    <>
      <PageHeader title="Người dùng" subtitle={`${all.length} tài khoản, ${active} đang hoạt động. Tài khoản bị vô hiệu hóa không đăng nhập được.`}
        actions={<Link className="ws-btn" data-variant="secondary" href="/app/settings/permissions">Phân quyền</Link>} />
      <InviteUserForm roles={roleOptions} />
      <form className="toolbar" role="search" action="/app/settings/users">
        <input type="hidden" name="st" value={st} />
        <label style={{ flex: "1 1 240px", maxWidth: 320 }}><span className="sr-only">Tìm tên hoặc email</span><input className="input" name="q" defaultValue={q} placeholder="Tìm tên hoặc email" /></label>
        <select className="sel-native" name="role" defaultValue={role} aria-label="Vai trò"><option value="">Tất cả vai trò</option>{roleOptions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
        <button className="ws-btn" data-variant="secondary" type="submit">Lọc</button>
        {chip("all", `Tất cả (${all.length})`)}{chip("active", `Hoạt động (${active})`)}{chip("locked", `Đã khóa (${all.length - active})`)}
      </form>
      {rows.length === 0 ? <Empty title="Không có người dùng nào khớp bộ lọc." /> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Đăng nhập cuối</th><th>Thao tác</th></tr></thead>
          <tbody>{rows.map((u) => (
            <tr key={u.id}><td><b>{u.name}</b><div className="ws-muted">{u.email}</div></td>
              <td>{u.id === me.id ? roleLabel(u.role) : <RoleSelect userId={u.id} role={u.role} roles={roleOptions} />}</td>
              <td>{u.active ? <Badge tone="success">Hoạt động</Badge> : <Badge tone="danger">Đã khóa</Badge>}</td>
              <td>{u.lastLoginAt ? fmtAgo(u.lastLoginAt, s.now) : "Chưa đăng nhập"}</td>
              <td><UserActions id={u.id} active={u.active} self={u.id === me.id} /></td></tr>))}</tbody></table></div>
      )}
      <p className="ws-muted" style={{ margin: 0 }}>Khóa tài khoản không xóa dữ liệu. Các chứng từ người đó đã tạo vẫn giữ nguyên tên trong nhật ký.</p>
    </>
  );
}
