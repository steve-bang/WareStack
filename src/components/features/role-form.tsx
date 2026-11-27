"use client";

import { ActionForm, Field, QuickAction, SubmitButton } from "@/components/ui/form";
import { PERMISSION_GROUPS } from "@/lib/permission-groups";
import { createRoleAction, deleteRoleAction, updateRoleAction } from "@/server/actions/roles";

export function RoleForm({ role }: { role?: { id: string; name: string; permissions: string[] } }) {
  const action = role ? updateRoleAction.bind(null, role.id) : createRoleAction;
  return (
    <div className="stack">
      <ActionForm action={action}>
        <Field label="Tên vai trò" hint="Ví dụ: Trưởng ca, Thủ kho Long An."><input className="input" name="name" defaultValue={role?.name} required maxLength={40} /></Field>
        {PERMISSION_GROUPS.map((g) => {
          const items = g.items.filter(([p]) => p !== "settings.manage");
          if (items.length === 0) return null;
          return (
            <fieldset key={g.title} style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", padding: 12, margin: 0 }}>
              <legend style={{ padding: "0 6px", fontWeight: 600 }}>{g.title}</legend>
              <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))" }}>
                {items.map(([p, label]) => <label key={p} className="row-gap"><input type="checkbox" name="perm" value={p} defaultChecked={role?.permissions.includes(p)} />{label}</label>)}
              </div>
            </fieldset>
          );
        })}
        <p className="ws-muted" style={{ margin: 0 }}>Quyền Cài đặt và quản lý người dùng chỉ dành cho chủ tài khoản, không gán được cho vai trò riêng.</p>
        <div><SubmitButton>{role ? "Lưu vai trò" : "Tạo vai trò"}</SubmitButton></div>
      </ActionForm>
      {role ? <div><QuickAction variant="danger" confirm="Xóa vai trò này?" action={deleteRoleAction.bind(null, role.id)}>Xóa vai trò</QuickAction></div> : null}
    </div>
  );
}
