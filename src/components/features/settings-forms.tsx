"use client";

import { useTransition } from "react";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import type { Role } from "@/domain/types";
import { THEMES, THEME_LABEL, type Theme } from "@/lib/theme";
import { changeOwnPasswordAction, setThemeAction } from "@/server/actions/profile";
import { createUserAction, renameCompanyAction, setUserRoleAction } from "@/server/actions/users";

export interface RoleOption { id: Role; label: string }

export function CompanyForm({ name }: { name: string }) {
  return (
    <ActionForm action={renameCompanyAction}>
      <Field label="Tên công ty" hint="Hiện trên phiếu in và trang đăng nhập."><input className="input" name="name" defaultValue={name} required maxLength={120} /></Field>
      <div><SubmitButton>Lưu tên công ty</SubmitButton></div>
    </ActionForm>
  );
}

export function InviteUserForm({ roles }: { roles: RoleOption[] }) {
  return (
    <details>
      <summary className="ws-btn" style={{ display: "inline-flex", cursor: "pointer" }}>Thêm người dùng</summary>
      <div style={{ marginTop: 12 }}>
        <ActionForm action={createUserAction} resetOnSuccess>
          <div className="row2">
            <Field label="Họ tên"><input className="input" name="name" required autoComplete="off" /></Field>
            <Field label="Email đăng nhập"><input className="input" name="email" type="email" required autoComplete="off" /></Field>
          </div>
          <div className="row2">
            <Field label="Vai trò"><select className="sel-native" name="role" defaultValue="warehouse_staff">{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
            <Field label="Mật khẩu ban đầu" hint="Từ 8 ký tự. Người dùng tự đổi ở trang Hồ sơ."><input className="input" name="password" type="text" minLength={8} required autoComplete="off" /></Field>
          </div>
          <div><SubmitButton>Thêm người dùng</SubmitButton></div>
        </ActionForm>
      </div>
    </details>
  );
}

export function RoleSelect({ userId, role, roles }: { userId: string; role: Role; roles: RoleOption[] }) {
  return (
    <ActionForm action={setUserRoleAction.bind(null, userId)}>
      <select className="sel-native" name="role" defaultValue={role} aria-label="Vai trò, đổi là lưu ngay" onChange={(e) => e.currentTarget.form?.requestSubmit()}>{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
    </ActionForm>
  );
}

export function ChangePasswordForm() {
  return (
    <ActionForm action={changeOwnPasswordAction} resetOnSuccess>
      <Field label="Mật khẩu hiện tại"><input className="input" name="current" type="password" autoComplete="current-password" required /></Field>
      <div className="row2">
        <Field label="Mật khẩu mới" hint="Từ 8 ký tự."><input className="input" name="next" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Field label="Nhập lại mật khẩu mới"><input className="input" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></Field>
      </div>
      <div><SubmitButton>Đổi mật khẩu</SubmitButton></div>
    </ActionForm>
  );
}

export function ThemePicker({ current }: { current: Theme }) {
  const [pending, start] = useTransition();
  return (
    <div className="theme-pick" role="group" aria-label="Giao diện">
      {THEMES.map((t) => (
        <button key={t} type="button" aria-pressed={current === t} disabled={pending} onClick={() => start(() => setThemeAction(t))}>{THEME_LABEL[t]}</button>
      ))}
    </div>
  );
}
