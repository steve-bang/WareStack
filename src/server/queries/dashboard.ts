import "server-only";
import { addDays, expiryInfo } from "@/domain/rules";
import type { Role } from "@/domain/types";
import { snapshot, stockByProduct } from "./shared";
import { getTasks } from "./tasks";

export interface DayBar {
  date: string;
  label: string;
  inbound: number;
  outbound: number;
  isToday: boolean;
}

export async function getDashboard(role: Role) {
  const s = await snapshot();
  const policy = s.db.company.policy;
  const tasks = await getTasks(role);

  const pendingDocs = s.db.receipts.filter((r) => r.status === "pending_approval").length + s.db.purchaseOrders.filter((p) => p.status === "pending_approval").length;
  const expiring = s.db.lots.filter((l) => l.onHand > 0 && ["warn", "danger", "expired"].includes(expiryInfo(l.expiry, s.today, policy.expiryWarnDays).tone)).length;
  const stock = stockByProduct(s);
  const low = s.db.products.filter((p) => p.status === "active" && (stock.get(p.id)?.available ?? 0) < p.minStock && (stock.get(p.id)?.onHand ?? 0) > 0).length;
  const late = s.db.issues.filter((i) => (i.status === "picking" || i.status === "packed") && i.dueDate < s.today).length;

  const days: DayBar[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = addDays(s.today, -i);
    days.push({ date, label: date.slice(8, 10) + "/" + date.slice(5, 7), inbound: 0, outbound: 0, isToday: i === 0 });
  }
  for (const m of s.db.movements) {
    const vn = new Date(new Date(m.at).getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
    const d = days.find((x) => x.date === vn);
    if (!d) continue;
    if (m.type === "receipt") d.inbound += m.qty;
    if (m.type === "issue") d.outbound += -m.qty;
  }
  const activity = [...s.db.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6).map((a) => ({ ...a, user: s.userName(a.userId) }));
  const expiringLots = s.db.lots
    .filter((l) => l.onHand > 0 && l.expiry)
    .map((l) => ({ l, e: expiryInfo(l.expiry, s.today, policy.expiryWarnDays) }))
    .filter((x) => ["warn", "danger", "expired"].includes(x.e.tone))
    .sort((a, b) => (a.e.days ?? 0) - (b.e.days ?? 0))
    .slice(0, 5)
    .map(({ l, e }) => ({ id: l.id, lotNo: l.lotNo, product: s.product(l.productId).name, sku: s.product(l.productId).sku, qty: l.onHand, wh: s.warehouseName(l.warehouseId), days: e.days ?? 0, tone: e.tone === "warn" ? "warn" : "danger", label: e.label }));
  const capacity = s.db.warehouses.map((w) => {
    const specs = s.db.layouts.filter((x) => x.warehouseId === w.id);
    const total = specs.reduce((n, x) => n + x.shelves * x.levels * x.slotCapacity, 0);
    const rows = new Set(specs.map((x) => x.row));
    const used = s.db.lots.filter((l) => l.warehouseId === w.id && l.onHand > 0).reduce((n, l) => { const m = /^([A-Z]+\d+)-/.exec(l.locationCode); return m && rows.has(m[1]!) ? n + l.onHand : n; }, 0);
    return { id: w.id, name: w.name, used, total, pct: total ? Math.min(100, Math.round((used / total) * 100)) : null };
  });
  return { tasks, kpis: { pendingDocs, expiring, low, late }, expiringLots, capacity, days, activity, warnDays: policy.expiryWarnDays, today: s.today, now: s.now };
}
