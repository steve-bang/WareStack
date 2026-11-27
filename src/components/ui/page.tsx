import Link from "next/link";
import { PrintButton } from "./print-button";
import { Icon, type IconName } from "./icon";
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-h">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="toolbar">{actions}</div> : null}
    </div>
  );
}

export function DocHeader({ crumbs, title, status, actions, hint }: {
  crumbs: { label: string; href?: string }[]; title: string; status?: ReactNode; actions?: ReactNode; hint?: ReactNode;
}) {
  return (
    <div className="doc-head">
      <div>
        <div className="crumb">
          {crumbs.map((c, i) => (
            <span key={c.label}>
              {i > 0 ? " / " : ""}
              {c.href ? <Link href={c.href}>{c.label}</Link> : c.label}
            </span>
          ))}
        </div>
        <h1>
          {title} {status}
        </h1>
      </div>
      {actions || hint ? (
        <div className="doc-act">
          {actions ? <div className="toolbar">{actions}<PrintButton /></div> : null}
          {hint ? <span className="why">{hint}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

export function Tabs({ items }: { items: { label: string; href: string; active: boolean }[] }) {
  return (
    <div className="toolbar" role="tablist">
      {items.map((t) => (
        <Link key={t.href} className="chip" role="tab" href={t.href} aria-selected={t.active}>
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function Card({ title, sub, children, actions }: { title?: string; sub?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card">
      {title || actions ? (
        <div className="toolbar" style={{ justifyContent: "space-between" }}>
          <div>
            {title ? <h2>{title}</h2> : null}
            {sub ? <p className="sub">{sub}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Kpi({ label, value, meta, href, icon, tone, children }: { label: string; value: ReactNode; meta?: ReactNode; href?: string; icon?: IconName; tone?: "danger" | "warning" | "info" | "success"; children?: ReactNode }) {
  const body = (
    <>
      {icon ? <span className="kpi-ico" aria-hidden="true"><Icon name={icon} /></span> : null}
      <span className="ws-kpi-label">{label}</span>
      <span className="ws-kpi-value">{value}</span>
      {meta ? <span className="ws-kpi-meta">{meta}</span> : null}
      {children}
    </>
  );
  return href ? (
    <Link href={href} className="ws-kpi" data-tone={tone} style={{ textDecoration: "none", color: "inherit" }}>
      {body}
    </Link>
  ) : (
    <div className="ws-kpi" data-tone={tone}>{body}</div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="ws-empty">
      <svg className="art" viewBox="0 0 84 64" fill="none" aria-hidden="true">
        <path d="M42 8 70 22 42 36 14 22z" fill="currentColor" opacity=".18" />
        <path d="M14 22v22l28 14 28-14V22M42 36v22" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" opacity=".7" />
        <path d="M14 22 42 8l28 14-28 14z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" opacity=".7" />
        <circle cx="66" cy="12" r="4" fill="var(--accent)" />
      </svg>
      <strong>{title}</strong>
      {children ? <div>{children}</div> : null}
      {action ? <div className="empty-act">{action}</div> : null}
    </div>
  );
}

export function Notice({ tone = "warning", children }: { tone?: "warning" | "danger" | "info" | "success"; children: ReactNode }) {
  const style =
    tone === "warning" ? undefined : { background: `var(--${tone}-bg)`, color: `var(--${tone}-fg)` };
  return (
    <div className="notice" role={tone === "danger" ? "alert" : "status"} style={{ whiteSpace: "pre-line", ...style }}>
      {children}
    </div>
  );
}

export function LifeBar({ label, tone, percent, sub }: { label: string; tone: string; percent: number; sub?: string }) {
  const t = tone === "warn" || tone === "danger" || tone === "expired" ? tone : undefined;
  return (
    <span className="life" data-tone={t}>
      <i style={{ ["--p" as string]: `${percent}%` }} />
      <b>{label}</b>
      {sub ? <small>{sub}</small> : null}
    </span>
  );
}
