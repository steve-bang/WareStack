"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { LogoMark } from "@/components/ui/logo";
import { useFrame } from "./app-frame";

interface Item {
  href: string;
  label: string;
  icon: IconName;
}

const GROUPS: { title?: string; items: Item[] }[] = [
  { items: [{ href: "/app", label: "Tổng quan", icon: "home" }, { href: "/app/tasks", label: "Việc cần xử lý", icon: "alert" }] },
  {
    title: "Hằng ngày",
    items: [
      { href: "/app/receiving", label: "Nhập kho", icon: "in" },
      { href: "/app/outbound", label: "Xuất kho", icon: "out" },
      { href: "/app/transfers", label: "Chuyển kho", icon: "swap" },
      { href: "/app/inventory/counts", label: "Kiểm kê", icon: "check" },
      { href: "/app/inventory", label: "Tồn kho", icon: "box" },
      { href: "/app/inventory/trace", label: "Truy xuất và thu hồi", icon: "shield" },
      { href: "/app/scan", label: "Quét mã", icon: "search" },
    ],
  },
  { title: "Kho", items: [{ href: "/app/warehouses", label: "Kho và vị trí", icon: "pin" }, { href: "/app/handover", label: "Bàn giao ca", icon: "clock" }] },
  { title: "Đối tác", items: [{ href: "/app/suppliers", label: "Nhà cung cấp", icon: "truck" }, { href: "/app/customers", label: "Khách hàng", icon: "users" }] },
  { title: "Quản lý", items: [{ href: "/app/products", label: "Danh mục", icon: "book" }, { href: "/app/reports", label: "Báo cáo", icon: "chart" }] },
];

export function Sidebar({ taskCount, canSettings, company }: { taskCount: number; canSettings: boolean; company: string }) {
  const path = usePathname();
  const { setNavOpen, toggleCollapsed } = useFrame();
  useEffect(() => { setNavOpen(false); }, [path, setNavOpen]);
  const active = (href: string) => (href === "/app" ? path === "/app" : href === "/app/inventory" ? path === href || (path.startsWith(href + "/") && !path.startsWith("/app/inventory/counts") && !path.startsWith("/app/inventory/trace") && !path.startsWith("/app/inventory/recalls"))
    : href === "/app/inventory/trace" ? path.startsWith("/app/inventory/trace") || path.startsWith("/app/inventory/recalls") : path === href || path.startsWith(href + "/"));
  return (
    <aside className="side" aria-label="Điều hướng">
      <Link href="/app" className="logo" style={{ textDecoration: "none" }}>
        <LogoMark />
        WareStack
      </Link>
      <nav aria-label="Menu chính">
        <ul className="nav">
          {GROUPS.flatMap((g) => [
            g.title ? <li key={g.title} className="nav-h">{g.title}</li> : null,
            ...g.items.map((it) => (
              <li key={it.href}>
                <Link href={it.href} aria-current={active(it.href) ? "page" : undefined} title={it.label}>
                  <Icon name={it.icon} />
                  {it.label}
                  {it.href === "/app/tasks" && taskCount > 0 ? <span className="nav-n" aria-label={`${taskCount} việc chưa xử lý`}>{taskCount}</span> : null}
                </Link>
              </li>
            )),
          ])}
        </ul>
      </nav>
      <ul className="nav push">
        {canSettings ? (
          <li>
            <Link href="/app/settings" aria-current={active("/app/settings") ? "page" : undefined} title="Cài đặt">
              <Icon name="gear" />
              Cài đặt
            </Link>
          </li>
        ) : null}
      </ul>
      <button type="button" className="collapse-btn" onClick={toggleCollapsed} aria-label="Thu gọn hoặc mở rộng thanh bên">
        <Icon name="panel" />
        <span>Thu gọn</span>
      </button>
      <div className="side-foot"><b>{company}</b>WareStack 1.3</div>
    </aside>
  );
}
