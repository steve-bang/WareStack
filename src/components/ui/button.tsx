import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface Common {
  variant?: Variant;
  children: ReactNode;
}

export function LinkButton({ href, variant = "primary", children }: Common & { href: string }) {
  return (
    <Link className="ws-btn" data-variant={variant === "primary" ? undefined : variant} href={href}>
      {children}
    </Link>
  );
}

export function Button({ variant = "primary", children, ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className="ws-btn" data-variant={variant === "primary" ? undefined : variant} {...rest}>
      {children}
    </button>
  );
}
