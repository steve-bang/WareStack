"use client";

import { ActionForm, QuickAction, SubmitButton } from "@/components/ui/form";
import { resetPasswordAction, setUserActiveAction } from "@/server/actions/users";

export function UserActions({ id, active, self }: { id: string; active: boolean; self: boolean }) {
  return (
    <div className="row-gap" style={{ alignItems: "flex-start" }}>
      <details>
        <summary className="link" style={{ cursor: "pointer" }}>Đặt lại mật khẩu</summary>
        <ActionForm action={resetPasswordAction.bind(null, id)} resetOnSuccess>
          <input className="input" name="password" type="text" minLength={8} required placeholder="Mật khẩu mới, từ 8 ký tự" autoComplete="off" aria-label="Mật khẩu mới" />
          <div><SubmitButton variant="secondary">Lưu mật khẩu</SubmitButton></div>
        </ActionForm>
      </details>
      {!self ? (
        <QuickAction variant="ghost" confirm={active ? "Vô hiệu hóa người dùng này? Họ sẽ bị đăng xuất." : undefined} action={setUserActiveAction.bind(null, id, !active)}>
          {active ? "Vô hiệu hóa" : "Kích hoạt lại"}
        </QuickAction>
      ) : null}
    </div>
  );
}
