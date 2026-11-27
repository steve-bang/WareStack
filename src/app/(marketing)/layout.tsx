import type { ReactNode } from "react";
import "@/styles/marketing.css";
import "@/styles/marketing-extra.css";
import { MarketingFooter, MarketingNav, TrialCta } from "@/components/marketing/chrome";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="lp">
      <a className="sr-only" href="#main">Bỏ qua menu</a>
      <MarketingNav />
      <main id="main">{children}</main>
      <TrialCta />
      <MarketingFooter />
    </div>
  );
}
