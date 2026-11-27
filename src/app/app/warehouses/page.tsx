import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, Empty, Kpi, PageHeader } from "@/components/ui/page";
import { expiryInfo } from "@/domain/rules";
import type { Lot } from "@/domain/types";
import { fmtDate, fmtNum } from "@/lib/format";
import { LayoutConfig } from "@/components/features/layout-forms";
import { can } from "@/domain/permissions";
import { requireUser } from "@/server/auth/current-user";
import { snapshot, workingWarehouse } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Kho và vị trí" };

const CODE = /^([A-Z]+)(\d+)-(\d+)-(\d+)$/;
const MIN_SHELVES = 6;
const MIN_LEVELS = 4;

type State = "empty" | "some" | "warn" | "hold" | "expired" | "counting";
const STATE_TEXT: Record<State, string> = { empty: "Trống", some: "Có hàng", warn: "Sắp hết hạn", hold: "Tạm giữ", expired: "Hết hạn", counting: "Đang kiểm kê" };
const FILTERS: { key: string; label: string; match: (s: State) => boolean }[] = [
  { key: "all", label: "Tất cả", match: () => true },
  { key: "expired", label: "Hết hạn", match: (s) => s === "expired" },
  { key: "warn", label: "Sắp hết hạn", match: (s) => s === "warn" },
  { key: "hold", label: "Tạm giữ chất lượng", match: (s) => s === "hold" },
  { key: "counting", label: "Đang kiểm kê", match: (s) => s === "counting" },
  { key: "empty", label: "Trống", match: (s) => s === "empty" },
];

export default async function WarehousesPage({ searchParams }: { searchParams: Promise<{ wh?: string; row?: string; loc?: string; q?: string; f?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const s = await snapshot();
  const wh = s.db.warehouses.find((w) => w.id === sp.wh) ?? (await workingWarehouse(s));
  if (!wh) return <><PageHeader title="Kho và vị trí" /><Empty title="Chưa có kho nào." /></>;
  const warn = s.db.company.policy.expiryWarnDays;
  const f = FILTERS.find((x) => x.key === sp.f) ?? FILTERS[0]!;
  const term = (sp.q ?? "").trim().toLowerCase();

  const countingLots = new Set(s.db.counts.filter((c) => c.status === "counting" || c.status === "pending_approval").flatMap((c) => c.lines.map((l) => l.lotId)));
  const lots = s.db.lots.filter((l) => l.warehouseId === wh.id && l.onHand > 0);
  const byLoc = new Map<string, Lot[]>();
  for (const l of lots) { const k = l.locationCode.toUpperCase(); byLoc.set(k, [...(byLoc.get(k) ?? []), l]); }
  const stateOf = (code: string): State => {
    const ls = byLoc.get(code) ?? [];
    if (ls.length === 0) return "empty";
    const tones = ls.map((l) => expiryInfo(l.expiry, s.today, warn).tone);
    if (tones.includes("expired")) return "expired";
    if (ls.some((l) => countingLots.has(l.id))) return "counting";
    if (ls.some((l) => l.qualityHold)) return "hold";
    if (tones.some((t) => t === "warn" || t === "danger")) return "warn";
    return "some";
  };

  // Dãy (A2, B1…) sinh từ mã vị trí thật; các vị trí không theo dạng dãy-kệ-tầng gom vào "Khu tạm".
  const specs = s.db.layouts.filter((x) => x.warehouseId === wh.id);
  const specOf = (k: string) => specs.find((x) => x.row === k);
  const dataDims = new Map<string, { shelves: number; levels: number }>();
  const temp = new Set<string>();
  for (const code of byLoc.keys()) {
    const m = CODE.exec(code);
    if (!m) { temp.add(code); continue; }
    const k = `${m[1]}${m[2]}`; const r = dataDims.get(k) ?? { shelves: 0, levels: 0 };
    r.shelves = Math.max(r.shelves, Number(m[3])); r.levels = Math.max(r.levels, Number(m[4])); dataDims.set(k, r);
  }
  const rows = new Map<string, { shelves: number; levels: number }>();
  for (const k of new Set([...dataDims.keys(), ...specs.map((x) => x.row)])) {
    const d = dataDims.get(k) ?? { shelves: 0, levels: 0 }; const sp0 = specOf(k);
    rows.set(k, { shelves: Math.max(d.shelves, sp0?.shelves ?? MIN_SHELVES), levels: Math.max(d.levels, sp0?.levels ?? MIN_LEVELS) });
  }
  const rowKeys = [...rows.keys()].sort();
  const rowKey = sp.row === "TAM" && temp.size > 0 ? "TAM" : rowKeys.includes(sp.row ?? "") ? sp.row! : rowKeys[0] ?? (temp.size > 0 ? "TAM" : "");
  const rowCells = (k: string): string[] => {
    const r = rows.get(k)!; const out: string[] = [];
    for (let lv = r.levels; lv >= 1; lv--) for (let sh = 1; sh <= r.shelves; sh++) out.push(`${k}-${String(sh).padStart(2, "0")}-${lv}`);
    return out;
  };
  const rowStats = (k: string) => { const cells = rowCells(k); const st = cells.map(stateOf); const sc = specOf(k); const pct = sc ? Math.round((cells.reduce((n, c) => n + qtyAt(c), 0) / (cells.length * sc.slotCapacity)) * 100) : null; return { pct, total: cells.length, used: st.filter((x) => x !== "empty").length, attention: st.filter((x) => ["expired", "warn", "hold"].includes(x)).length }; };

  const allCodes = [...rows.keys()].flatMap(rowCells).concat([...temp]);
  const states = allCodes.map(stateOf);
  const total = allCodes.length, used = states.filter((x) => x !== "empty").length;
  const attention = states.filter((x) => ["expired", "warn", "hold"].includes(x)).length;
  const loc = sp.loc && (allCodes.includes(sp.loc) || byLoc.has(sp.loc)) ? sp.loc : "";
  const href = (o: Record<string, string>) => `/app/warehouses?${new URLSearchParams({ wh: wh.id, row: rowKey, loc, q: sp.q ?? "", f: f.key, ...o }).toString()}`;
  const dim = (code: string) => (term && !(byLoc.get(code) ?? []).some((l) => `${s.product(l.productId).sku} ${s.product(l.productId).name} ${l.lotNo}`.toLowerCase().includes(term)) && !code.toLowerCase().includes(term)) || !f.match(stateOf(code));
  const fCount = (k: string) => allCodes.filter((c) => FILTERS.find((x) => x.key === k)!.match(stateOf(c))).length;
  const capOf = (code: string) => { const m = CODE.exec(code); return m ? specOf(`${m[1]}${m[2]}`)?.slotCapacity : undefined; };
  const qtyAt = (code: string) => (byLoc.get(code) ?? []).reduce((n, l) => n + l.onHand, 0);
  const capCells = allCodes.filter((c) => capOf(c));
  const capTotal = capCells.reduce((n, c) => n + (capOf(c) ?? 0), 0);
  const capUsed = capCells.reduce((n, c) => n + qtyAt(c), 0);
  const detailLots = loc ? byLoc.get(loc) ?? [] : [];

  const Cell = ({ code, label }: { code: string; label?: string }) => {
    const st = stateOf(code); const ls = byLoc.get(code) ?? [];
    return (
      <Link className="x-cell" href={href({ loc: code })} data-s={st === "empty" || st === "counting" ? undefined : st} aria-current={loc === code ? "true" : undefined}
        style={{ opacity: dim(code) ? 0.35 : 1, ...(st === "counting" ? { borderStyle: "dashed", borderColor: "var(--info-fg)" } : {}) }}
        aria-label={`${code}: ${STATE_TEXT[st]}${ls.length ? `, ${ls.length} lô` : ""}`}>
        <span>{label ?? code}</span><small>{ls.length ? (capOf(code) ? `${Math.round((qtyAt(code) / capOf(code)!) * 100)}% · ${ls.length} lô` : `${ls.length} lô · ${fmtNum(qtyAt(code))}`) : STATE_TEXT[st]}</small>
      </Link>
    );
  };

  return (
    <>
      <PageHeader title="Kho và vị trí" subtitle={`${wh.name} · ${rowKeys.length} dãy · cập nhật từ tồn thật. Mã vị trí: dãy, kệ, tầng (A2-03-1 là dãy A2, kệ 03, tầng 1).`} />
      {can(user.role, "layout.manage") ? <LayoutConfig warehouseId={wh.id} specs={specs.map(({ id, row, shelves, levels, slotCapacity }) => ({ id, row, shelves, levels, slotCapacity }))} /> : null}
      <div className="grid-kpi">
        <Kpi label="Tổng vị trí" value={fmtNum(total)} />
        <Kpi label="Mức sử dụng sức chứa" value={capTotal ? `${Math.round((capUsed / capTotal) * 100)}%` : "Chưa cấu hình"} meta={capTotal ? `${fmtNum(capUsed)} / ${fmtNum(capTotal)} đơn vị ở các dãy đã cấu hình` : "Bấm Cấu hình cấu trúc để nhập sức chứa"} />
        <Kpi label="Vị trí có hàng" value={fmtNum(used)} meta={`${total ? Math.round((used / total) * 100) : 0}% số vị trí, còn ${fmtNum(total - used)} trống`} />
        <Kpi label="Cần chú ý" value={`${attention} vị trí`} meta="Hết hạn, sắp hết hạn hoặc tạm giữ" />
      </div>
      <form className="toolbar" role="search" action="/app/warehouses">
        <input type="hidden" name="wh" value={wh.id} /><input type="hidden" name="row" value={rowKey} /><input type="hidden" name="f" value={f.key} />
        <label style={{ flex: "1 1 260px", maxWidth: 360 }}><span className="sr-only">Tìm SKU, lô hoặc mã vị trí</span><input className="input" name="q" defaultValue={sp.q ?? ""} placeholder="Tìm SKU, lô hoặc mã vị trí" /></label>
        {FILTERS.map((x) => <Link key={x.key} className="chip" aria-pressed={f.key === x.key} href={href({ f: x.key, loc: "" })}>{x.label}{x.key === "all" ? "" : ` (${fCount(x.key)})`}</Link>)}
      </form>
      <div className="cols">
        <Card title="Cấu trúc">
          <div className="toolbar" style={{ marginBottom: 12 }}>{s.db.warehouses.map((w) => <Link key={w.id} className="chip" aria-pressed={w.id === wh.id} href={`/app/warehouses?wh=${w.id}`}>{w.name}</Link>)}</div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4, minWidth: 220 }}>
            {rowKeys.map((k) => { const st = rowStats(k); return (
              <li key={k}><Link className="chip" style={{ display: "flex", justifyContent: "space-between", width: "100%" }} aria-pressed={k === rowKey} href={href({ row: k, loc: "" })}>
                <span>Dãy {k}</span><span>{st.attention > 0 ? `▲ ${st.attention} · ` : ""}{st.pct ?? (st.total ? Math.round((st.used / st.total) * 100) : 0)}%</span></Link></li>); })}
            {temp.size > 0 ? <li><Link className="chip" style={{ display: "flex", justifyContent: "space-between", width: "100%" }} aria-pressed={rowKey === "TAM"} href={href({ row: "TAM", loc: "" })}><span>Khu tạm</span><span>{temp.size} vị trí</span></Link></li> : null}
          </ul>
        </Card>
        <Card title={rowKey === "TAM" ? "Khu tạm" : `Dãy ${rowKey}`} sub={rowKey === "TAM" ? "Vị trí chờ cất: hàng nhận chuyển kho, hàng khách trả. Cất vào vị trí thật bằng Chuyển vị trí ở trang lô." : `${rowStats(rowKey).total} vị trí · ${rowStats(rowKey).pct !== null ? `đầy ${rowStats(rowKey).pct}% sức chứa` : `${rowStats(rowKey).used} vị trí có hàng`}`}>
          {!rowKey ? <Empty title="Kho này chưa có hàng nên chưa có sơ đồ." /> : rowKey === "TAM" ? (
            <div className="x-map" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))" }}>{[...temp].sort().map((c) => <Cell key={c} code={c} />)}</div>
          ) : (
            <div className="x-map" style={{ gridTemplateColumns: `64px repeat(${rows.get(rowKey)!.shelves}, minmax(76px,1fr))` }}>
              <span />{Array.from({ length: rows.get(rowKey)!.shelves }, (_, i) => <span key={i} className="h">Kệ {String(i + 1).padStart(2, "0")}</span>)}
              {Array.from({ length: rows.get(rowKey)!.levels }, (_, i) => rows.get(rowKey)!.levels - i).map((lv) => (
                <div key={lv} style={{ display: "contents" }}>
                  <span className="h">Tầng {lv}</span>
                  {Array.from({ length: rows.get(rowKey)!.shelves }, (_, i) => `${rowKey}-${String(i + 1).padStart(2, "0")}-${lv}`).map((c) => <Cell key={c} code={c} />)}
                </div>
              ))}
            </div>
          )}
          <div className="x-legend"><span><i style={{ background: "var(--surface-200)" }} />Trống</span><span><i style={{ background: "var(--selection)" }} />Có hàng</span><span><i style={{ background: "var(--warning-bg)" }} />Sắp hết hạn</span><span><i style={{ background: "var(--danger-bg)" }} />Hết hạn</span><span><i style={{ background: "var(--info-bg)" }} />Tạm giữ</span></div>
        </Card>
        <Card title={loc || "Vị trí"} sub={loc ? STATE_TEXT[stateOf(loc)] : "Bấm một ô trên sơ đồ để xem hàng tại vị trí đó."}>
          {!loc ? <Empty title="Chưa chọn vị trí." /> : detailLots.length === 0 ? <Empty title="Vị trí đang trống.">Chuyển hàng vào từ trang chi tiết lô.</Empty> : (
            <div className="stack">
              {detailLots.sort((a, b) => (a.expiry ?? "9999").localeCompare(b.expiry ?? "9999")).map((l) => { const p = s.product(l.productId); const e = expiryInfo(l.expiry, s.today, warn); return (
                <div key={l.id} className="card" style={{ padding: 12 }}>
                  <div><Link className="link" href={`/app/inventory/${l.id}`}>{l.lotNo}</Link> · {p.sku} {l.qualityHold ? <Badge tone="warning">Tạm giữ</Badge> : null}</div>
                  <div>{p.name}</div>
                  <div className="ws-muted">Hạn {l.expiry ? fmtDate(l.expiry) : "không có"} · {e.label}</div>
                  <div><b>{fmtNum(l.onHand)} {p.unit.toLowerCase()}</b> · đang giữ {fmtNum(l.reserved)}</div>
                </div>); })}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
