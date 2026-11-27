import type { Metadata } from "next";
import Link from "next/link";
import { TrialForm } from "@/components/marketing/lead-form";

export const metadata: Metadata = { title: "Đăng ký dùng thử" };

export default function RegisterPage() {
  return (
    <section className="l-sec" style={{ paddingBlock: 64 }}>
      <div className="l-w" style={{ maxWidth: 640 }}>
        <h1 style={{ margin: 0, font: "700 36px/46px var(--font-sans)" }}>Đăng ký dùng thử</h1>
        <p style={{ color: "var(--ink-muted)" }}>Để lại thông tin, chúng tôi gửi lời mời tạo tài khoản trong giờ làm việc. Muốn xem ngay, vào <Link className="link" href="/login">bản demo</Link> với tài khoản mẫu.</p>
        <TrialForm source="register" />
      </div>
    </section>
  );
}
