"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { useFrame } from "./app-frame";

export interface PaletteItem { id: string; group: string; label: string; hint?: string; href: string; icon: IconName }

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

/** Bảng lệnh Ctrl K: nhảy tới trang, làm việc thường gặp, tìm sản phẩm. */
export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const { paletteOpen, setPaletteOpen } = useFrame();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (paletteOpen) { setQ(""); setSel(0); setTimeout(() => inputRef.current?.focus(), 10); } }, [paletteOpen]);

  const results = useMemo(() => {
    const t = fold(q.trim());
    if (!t) return items.filter((i) => i.group !== "Sản phẩm").slice(0, 14);
    const hits = items.filter((i) => fold(`${i.label} ${i.hint ?? ""}`).includes(t)).slice(0, 24);
    const search: PaletteItem = { id: "q", group: "Tìm kiếm", label: `Tìm “${q.trim()}” trong Tồn kho`, hint: "SKU, tên, số lô, vị trí", href: `/app/inventory?q=${encodeURIComponent(q.trim())}`, icon: "search" };
    return [...hits, search];
  }, [q, items]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [sel]);

  if (!paletteOpen) return null;
  const go = (href: string) => { setPaletteOpen(false); router.push(href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((v) => Math.min(results.length - 1, v + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((v) => Math.max(0, v - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const r = results[sel]; if (r) go(r.href); }
    else if (e.key === "Escape") { e.preventDefault(); setPaletteOpen(false); }
  };
  let last = "";
  return (
    <div className="pal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) setPaletteOpen(false); }}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Bảng lệnh" onKeyDown={onKey}>
        <div className="q">
          <Icon name="search" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gõ để tìm trang, việc cần làm, sản phẩm…" aria-label="Tìm trang, việc, sản phẩm" role="combobox" aria-expanded="true" aria-controls="pal-list" autoComplete="off" />
          <kbd>Esc</kbd>
        </div>
        <div className="pal-list" id="pal-list" role="listbox" ref={listRef}>
          {results.length === 0 ? <div className="pal-empty">Không có kết quả.</div> : results.map((r, i) => {
            const head = r.group !== last ? <div className="pal-g" key={`g-${r.group}-${i}`}>{r.group}</div> : null;
            last = r.group;
            return (
              <div key={r.id} style={{ display: "contents" }}>
                {head}
                <div className="pal-r" role="option" aria-selected={i === sel} onMouseMove={() => setSel(i)} onClick={() => go(r.href)}>
                  <i><Icon name={r.icon} /></i>
                  <span><b>{r.label}</b>{r.hint ? <small>{r.hint}</small> : null}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="pal-ft"><span>↑ ↓ chọn</span><span>Enter mở</span><span>Esc đóng</span></div>
      </div>
    </div>
  );
}
