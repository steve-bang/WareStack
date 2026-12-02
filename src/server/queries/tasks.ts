import "server-only";
import { can } from "@/domain/permissions";
import { expiryInfo, poTotal } from "@/domain/rules";
import type { Role } from "@/domain/types";
import { fmtDateTime, fmtNum, fmtVnd } from "@/lib/format";
import { snapshot, stockByProduct } from "./shared";

export interface Task {
  id: string;
  tone: "danger" | "warning" | "info";
  tag: string;
  title: string;
  detail: string;
  href: string;
  cta: string;
}

/** Việc đang chờ người dùng, suy ra từ dữ liệu hiện tại. Sắp theo mức khẩn: đỏ, vàng, xanh. */
export async function getTasks(role: Role): Promise<Task[]> {
  const s = await snapshot();
  const out: Task[] = [];
  const policy = s.db.company.policy;

  if (can(role, "recall.manage")) {
    for (const rc of s.db.recalls.filter((x) => x.status === "open")) {
      const unack = rc.notices.filter((n) => !n.acknowledgedAt).length;
      const left = rc.notices.reduce((t, n) => t + n.delivered - n.returned, 0);
      const p = s.product(rc.productId);
      out.push({
        id: `recall-${rc.id}`, tone: "danger", tag: "Thu hồi", title: `${rc.no}: ${p.name}, lô ${rc.lotNo}`,
        detail: unack > 0 ? `Còn ${unack} khách chưa xác nhận, ${fmtNum(left)} ${p.unit.toLowerCase()} chưa thu hồi. Hàng có thể đang được bán.` : `Đã liên lạc đủ khách, còn ${fmtNum(left)} ${p.unit.toLowerCase()} chưa thu hồi.`,
        href: `/app/inventory/recalls/${rc.id}`, cta: "Mở đợt thu hồi",
      });
    }
  }

  for (const lot of s.db.lots) {
    if (lot.onHand <= 0) continue;
    const info = expiryInfo(lot.expiry, s.today, policy.expiryWarnDays);
    const p = s.product(lot.productId);
    if (info.tone === "expired" && can(role, "stock.dispose")) {
      out.push({
        id: `exp-${lot.id}`, tone: "danger", tag: "Hết hạn", title: `${p.name}, lô ${lot.lotNo}`,
        detail: `${fmtNum(lot.onHand)} ${p.unit.toLowerCase()} tại ${lot.locationCode} đã tự loại khỏi tồn khả dụng, không xuất được. Lập phiếu hủy hoặc trả nhà cung cấp.`,
        href: `/app/inventory/${lot.id}`, cta: "Lập phiếu hủy",
      });
    } else if (lot.qualityHold) {
      out.push({
        id: `hold-${lot.id}`, tone: "warning", tag: "Tạm giữ", title: `${p.name}, lô ${lot.lotNo}`,
        detail: `${fmtNum(lot.onHand)} ${p.unit.toLowerCase()} đang tạm giữ chất lượng, chưa xuất được.`, href: `/app/inventory/${lot.id}`, cta: "Xem lô",
      });
    }
  }
  if (can(role, "receipt.approve")) {
    for (const r of s.db.receipts.filter((x) => x.status === "pending_approval")) {
      const qty = r.lines.reduce((t, l) => t + l.delivered - l.rejected, 0);
      const ord = r.lines.reduce((t, l) => t + l.ordered, 0);
      out.push({
        id: `rc-${r.id}`, tone: "info", tag: "Chờ duyệt", title: `Phiếu nhập ${r.no}, ${s.supplierName(r.supplierId)}`,
        detail: `Nhận ${fmtNum(qty)}${ord ? ` / ${fmtNum(ord)}` : ""} đơn vị. ${s.userName(r.createdBy)} gửi lúc ${fmtDateTime(r.submittedAt ?? r.createdAt)}.`,
        href: `/app/receiving/receipts/${r.id}`, cta: "Xem và duyệt",
      });
    }
  }
  if (can(role, "stock.transfer")) {
    for (const t of s.db.whTransfers.filter((x) => x.status === "in_transit")) {
      out.push({
        id: `ck-${t.id}`, tone: "info", tag: "Chờ nhận", title: `Phiếu chuyển ${t.no}, ${s.warehouseName(t.fromWarehouseId)} → ${s.warehouseName(t.toWarehouseId)}`,
        detail: `${fmtNum(t.lines.reduce((n, l) => n + l.qty, 0))} đơn vị đang vận chuyển${t.expectedAt ? `, dự kiến đến ${t.expectedAt.split("-").reverse().join("/")}` : ""}. Kho nhận xác nhận khi hàng về.`,
        href: `/app/transfers/${t.id}`, cta: "Nhận hàng",
      });
    }
  }
  if (can(role, "count.approve")) {
    for (const t of s.db.whTransfers.filter((x) => x.status === "variance")) {
      out.push({
        id: `ckv-${t.id}`, tone: "warning", tag: "Nhận lệch", title: `Phiếu chuyển ${t.no} nhận lệch`,
        detail: "Hàng nhận thiếu hoặc hỏng so với phiếu gửi. Ghi nguyên nhân để chốt chênh lệch.", href: `/app/transfers/${t.id}`, cta: "Chốt chênh lệch",
      });
    }
  }
  if (can(role, "po.approve")) {
    for (const po of s.db.purchaseOrders.filter((x) => x.status === "pending_approval")) {
      out.push({
        id: `po-${po.id}`, tone: "info", tag: "Chờ duyệt", title: `Đơn mua ${po.no}, ${s.supplierName(po.supplierId)}`,
        detail: `Giá trị ${fmtVnd(poTotal(po.lines))}, vượt ngưỡng ${fmtVnd(policy.poThreshold)}. ${s.userName(po.createdBy)} lập.`,
        href: `/app/receiving/po/${po.id}`, cta: "Xem và duyệt",
      });
    }
  }
  const open = s.db.issues.filter((i) => i.status === "picking" || i.status === "packed");
  const late = open.filter((i) => i.dueDate < s.today);
  if (late.length > 0) {
    out.push({
      id: "late", tone: "danger", tag: "Trễ giao", title: `${late.length} phiếu xuất quá hạn giao`,
      detail: late.map((i) => i.no).join(", "), href: "/app/outbound?tab=issues&filter=late", cta: "Xem phiếu trễ",
    });
  }
  for (const i of open.filter((x) => x.lines.some((l) => l.short > 0))) {
    const l = i.lines.find((x) => x.short > 0)!;
    const p = s.product(l.productId);
    out.push({
      id: `short-${i.id}`, tone: "warning", tag: "Thiếu hàng", title: `Phiếu ${i.no} thiếu ${fmtNum(l.short)} ${p.unit.toLowerCase()} ${p.name}`,
      detail: `Khách ${s.customerName(i.customerId)}. Giữ hàng bù khi hàng về, hoặc hủy đơn.`, href: `/app/outbound/issues/${i.id}`, cta: "Xử lý",
    });
  }
  const stock = stockByProduct(s);
  for (const p of s.db.products.filter((x) => x.status === "active")) {
    const st = stock.get(p.id)!;
    if (st.available < p.minStock && st.onHand > 0) {
      out.push({
        id: `low-${p.id}`, tone: "warning", tag: "Tồn thấp", title: `${p.sku} ${p.name}`,
        detail: `Khả dụng ${fmtNum(st.available)} ${p.unit.toLowerCase()}, thấp hơn mức tối thiểu ${fmtNum(p.minStock)}.`, href: `/app/products/${p.id}`, cta: "Xem sản phẩm",
      });
    }
  }
  const rank = { danger: 0, warning: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
