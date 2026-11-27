"use client";

import { Icon } from "@/components/ui/icon";
import { useFrame } from "./app-frame";

export function MenuButton() {
  const { navOpen, setNavOpen } = useFrame();
  return (
    <button type="button" className="iconbtn menu-btn" aria-label="Mở menu" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}>
      <Icon name="menu" />
    </button>
  );
}

export function SearchButton() {
  const { setPaletteOpen } = useFrame();
  return (
    <button type="button" className="search" onClick={() => setPaletteOpen(true)} aria-label="Tìm kiếm và lệnh nhanh (Ctrl K)">
      <Icon name="search" />
      <span className="txt">Tìm sản phẩm, lô, hoặc nhảy tới trang…</span>
      <kbd aria-hidden="true">Ctrl K</kbd>
    </button>
  );
}
