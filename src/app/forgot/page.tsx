import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default async function ForgotPage() {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <main className="auth-form" data-theme={theme} style={{ minHeight: "100vh", background: "var(--surface-100)", color: "var(--ink)" }}>
      <div className="auth-card">
        <h1>Quên mật khẩu</h1>
        <p className="ws-muted" style={{ margin: 0 }}>Nhờ chủ tài khoản của công ty bạn đặt lại: vào Cài đặt, mục Người dùng, chọn Đặt lại mật khẩu cho bạn. Sau khi đổi, bạn đăng nhập lại bằng mật khẩu mới.</p>
        <p className="ws-muted" style={{ margin: 0 }}>Bạn là chủ tài khoản và không vào được? Nhắn Zalo cho WareStack, chúng tôi xác minh rồi hỗ trợ.</p>
        <Link className="ws-btn" data-variant="secondary" href="/login">Về trang đăng nhập</Link>
      </div>
    </main>
  );
}
