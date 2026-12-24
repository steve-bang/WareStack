import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/current-user";
import { operatorStore } from "@/server/db/current";
import { controlPlane } from "@/server/db/tenants";
import { DEMO_PASSWORD } from "@/server/db/seed";
import { roleLabel, setCustomRoles } from "@/domain/permissions";
import { LogoMark } from "@/components/ui/logo";
import { cookies } from "next/headers";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/app");
  const { next } = await searchParams;
  const demo = process.env.DEMO_MODE !== "0";
  const cp = controlPlane();
  const askCompany = cp ? (await cp.countActive()) > 1 : false; // chỉ hỏi mã công ty khi hệ thống có nhiều công ty
  const accounts = demo ? await (async () => { const d = await (await operatorStore()).read(); setCustomRoles(d.roles); return d.users.map((u) => ({ email: u.email, name: u.name, role: roleLabel(u.role) })); })() : [];
  return (
    <div className="auth" data-theme={parseTheme((await cookies()).get(THEME_COOKIE)?.value)}>
      <div className="auth-brand">
        <div className="logo" style={{ color: "var(--on-brand)", display: "flex", alignItems: "center" }}>
          <LogoMark size={34} />
          WareStack
        </div>
        <div style={{ position: "relative", zIndex: 1 }}>
          <h2>Biết chính xác hàng nào còn, ở đâu, hạn đến khi nào.</h2>
          <ul className="auth-points">
            {["Tồn theo lô và hạn dùng, tự chọn lô hết hạn trước khi bán (FEFO).", "Mọi nhập, xuất, kiểm kê đều có phiếu, có người duyệt, có nhật ký.", "Làm việc trên máy tính ở văn phòng và trên điện thoại ở kho."].map((t) => (
              <li key={t}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>{t}</li>
            ))}
          </ul>
        </div>
        <svg className="auth-art" viewBox="0 0 420 300" fill="none" aria-hidden="true">
          <g stroke="#7be3c8" strokeWidth="2" strokeLinejoin="round">
            <path d="M210 40 340 105 210 170 80 105z" fill="#12c79a" fillOpacity=".22" />
            <path d="M80 105v70l130 65 130-65v-70M210 170v70" />
            <path d="M80 175l130 65M340 175 210 240" opacity=".4" />
          </g>
          <circle cx="330" cy="46" r="10" fill="#12c79a" />
        </svg>
        <small style={{ color: "var(--on-brand-muted)", position: "relative", zIndex: 1 }}>© 2026 WareStack</small>
      </div>
      <div className="auth-form">
        <div className="auth-card">
          <div>
            <h1>Đăng nhập</h1>
            <p className="ws-muted" style={{ margin: "4px 0 0" }}>Dùng email công việc bạn đã đăng ký.</p>
          </div>
          <LoginForm next={next} askCompany={askCompany} demoAccounts={accounts} demoPassword={demo ? DEMO_PASSWORD : null} />
        </div>
      </div>
    </div>
  );
}
