import Link from "next/link";
import { SITE } from "@/config/site";
import { TrialForm } from "./lead-form";

export function MarketingNav() {
  return (
    <nav className="lp-nav" aria-label="Menu chính">
      <div className="l-w">
        <Link href="/" className="logo" style={{ textDecoration: "none" }}><i />WareStack</Link>
        <div className="l-links">
          {SITE.nav.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
        </div>
        <div className="toolbar">
          <Link className="ws-btn" data-variant="ghost" href="/login">Đăng nhập</Link>
          <Link className="ws-btn" href="/register">Đăng ký dùng thử</Link>
        </div>
      </div>
    </nav>
  );
}

export function TrialCta() {
  return (
    <section className="lp-cta" id="lien-he">
      <div className="l-w">
        <div>
          <h2>Dùng thử cho kho của bạn</h2>
          <p>Để lại thông tin, chúng tôi gửi lời mời tạo tài khoản. Muốn xem trước, nhắn Zalo để đặt lịch 20 phút.</p>
        </div>
        <TrialForm />
      </div>
    </section>
  );
}

export function MarketingFooter() {
  return (
    <footer className="lp-foot">
      <div className="l-w">
        <span>© {new Date().getFullYear()} WareStack</span>
        <span>
          {SITE.footer.map((f, i) => (
            <span key={f.href + f.label}>{i > 0 ? " · " : ""}<Link href={f.href}>{f.label}</Link></span>
          ))}
        </span>
      </div>
    </footer>
  );
}
