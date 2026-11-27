"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface Ctx {
  navOpen: boolean;
  setNavOpen: (v: boolean) => void;
  collapsed: boolean;
  toggleCollapsed: () => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
}
const FrameCtx = createContext<Ctx | null>(null);
export const useFrame = () => {
  const c = useContext(FrameCtx);
  if (!c) throw new Error("useFrame ngoài AppFrame");
  return c;
};

const KEY = "ws_side_collapsed";

/** Khung ứng dụng: giữ trạng thái menu di động, thu gọn thanh bên và bảng lệnh. */
export function AppFrame({ theme, children }: { theme: string; children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    try { setCollapsed(localStorage.getItem(KEY) === "1"); } catch { /* trình duyệt chặn lưu trữ */ }
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaletteOpen((v) => !v); }
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const toggleCollapsed = useCallback(() => {
    setCollapsed((v) => {
      try { localStorage.setItem(KEY, v ? "0" : "1"); } catch { /* bỏ qua */ }
      return !v;
    });
  }, []);
  const value = useMemo(() => ({ navOpen, setNavOpen, collapsed, toggleCollapsed, paletteOpen, setPaletteOpen }), [navOpen, collapsed, toggleCollapsed, paletteOpen]);
  return (
    <FrameCtx.Provider value={value}>
      <div className="app" data-theme={theme} data-nav={navOpen ? "open" : undefined} data-collapsed={collapsed ? "" : undefined}>
        {children}
        <div className="nav-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
      </div>
    </FrameCtx.Provider>
  );
}
