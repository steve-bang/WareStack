"use client";

import Link from "next/link";
import { useRef } from "react";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { loginAction } from "@/server/actions/auth";

interface Props {
  next?: string;
  askCompany?: boolean;
  demoAccounts: { email: string; name: string; role: string }[];
  demoPassword: string | null;
}

export function LoginForm({ next, askCompany, demoAccounts, demoPassword }: Props) {
  const formRef = useRef<HTMLDivElement>(null);
  function fill(email: string) {
    const root = formRef.current;
    if (!root || !demoPassword) return;
    (root.querySelector("input[name=email]") as HTMLInputElement).value = email;
    (root.querySelector("input[name=password]") as HTMLInputElement).value = demoPassword;
    (root.querySelector("input[name=password]") as HTMLInputElement).form?.requestSubmit();
  }
  return (
    <div ref={formRef} className="stack">
      <ActionForm action={loginAction}>
        <input type="hidden" name="next" value={next ?? ""} />
        {askCompany ? (
          <Field label="Mã công ty" hint="Mã do WareStack gửi khi mở tài khoản. Để trống nếu bạn dùng tài khoản mặc định.">
            <input className="input" name="company" autoComplete="organization" autoCapitalize="none" spellCheck={false} placeholder="vi-du-congty" />
          </Field>
        ) : null}
        <Field label="Email">
          <input className="input" name="email" type="email" autoComplete="username" required placeholder="ten@congty.vn" />
        </Field>
        <Field label="Mật khẩu">
          <input className="input" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton pendingLabel="Đang đăng nhập…">Đăng nhập</SubmitButton>
        <Link className="link" href="/forgot">Quên mật khẩu?</Link>
      </ActionForm>
      {demoPassword ? (
        <div className="demo-list" aria-label="Tài khoản dùng thử">
          <strong>Tài khoản dùng thử</strong>
          <span className="ws-muted">Chọn một vai trò để vào ngay. Mỗi vai trò thấy và làm được những việc khác nhau.</span>
          {demoAccounts.map((a) => (
            <button key={a.email} type="button" onClick={() => fill(a.email)}>
              <span>{a.name}</span>
              <span className="ws-muted">{a.role}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
