"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface SettingsNavItem { href: string; label: string }

export function SettingsNav({ groups }: { groups: { title: string; items: SettingsNavItem[] }[] }) {
  const path = usePathname();
  return (
    <nav className="set-nav" aria-label="Cài đặt">
      {groups.map((g) => (
        <div key={g.title}>
          <h2>{g.title}</h2>
          <ul>
            {g.items.map((i) => (
              <li key={i.href}><Link href={i.href} aria-current={path === i.href ? "page" : undefined}>{i.label}</Link></li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
