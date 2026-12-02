import type { Metadata } from "next";
import Link from "next/link";
import { FlowChart } from "@/components/features/flow-chart";
import { Badge } from "@/components/ui/badge";
import { Icon, type IconName } from "@/components/ui/icon";
import { Empty, Kpi } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtAgo, fmtLongDate, fmtTime } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { getDashboard } from "@/server/queries/dashboard";
import { snapshot, workingWarehouse } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Tổng quan" };

const TONE = { danger: "danger", warning: "warning", info: "info" } as const;

const ACTION_LABEL: Record<string, string> = {
  "receipt.approve": "duyệt phiếu nhập", "receipt.submit": "gửi duyệt phiếu nhập", "receipt.create": "lập phiếu nhập", "receipt.reject": "trả lại phiếu nhập",
  "po.create": "tạo đơn mua", "po.submit": "gửi duyệt đơn mua", "po.approve": "duyệt đơn mua", "po.send": "gửi đơn mua", "po.cancel": "hủy đơn mua",
  "so.create": "tạo đơn bán", "so.confirm": "xác nhận đơn bán", "so.cancel": "hủy đơn bán", "issue.pack": "đóng gói", "issue.deliver": "xác nhận xuất kho",
  "issue.reallocate": "giữ hàng bù", "stock.dispose": "hủy hàng", "stock.hold": "tạm giữ lô", "stock.release": "bỏ tạm giữ lô", "product.create": "thêm sản phẩm",
  "product.update": "sửa sản phẩm", "product.status": "đổi trạng thái sản phẩm", "policy.update": "đổi chính sách duyệt", "supplier.create": "thêm nhà cung cấp", "customer.create": "thêm khách hàng",
  "company.rename": "đổi tên công ty", "count.start": "bắt đầu kiểm kê", "count.submit": "gửi kết quả kiểm kê", "count.approve": "duyệt kiểm kê", "count.cancel": "hủy kiểm kê",
  "handover.create": "lập bàn giao ca", "handover.ack": "xác nhận bàn giao ca", "layout.save": "lưu sơ đồ kho", "layout.delete": "xóa sơ đồ kho",
  "period.lock": "khóa kỳ", "period.reopen": "mở lại kỳ", "return.create": "lập phiếu trả hàng", "return.approve": "duyệt trả hàng", "return.reject": "từ chối trả hàng",
  "role.create": "tạo vai trò", "role.update": "sửa vai trò", "role.delete": "xóa vai trò", "stock.import": "nhập tồn đầu", "stock.transfer": "chuyển kho",
  "transfer.create": "tạo phiếu chuyển kho", "transfer.send": "xuất chuyển kho", "transfer.receive": "nhận hàng chuyển kho", "transfer.cancel": "hủy chuyển kho", "transfer.close": "đóng phiếu chuyển kho",
  "trip.create": "tạo chuyến giao", "trip.depart": "xuất phát chuyến giao", "trip.complete": "hoàn tất chuyến giao", "trip.fail": "báo giao thất bại", "trip.cancel": "hủy chuyến giao",
  "user.create": "thêm người dùng", "user.role": "đổi vai trò người dùng", "user.activate": "mở lại tài khoản", "user.deactivate": "khóa tài khoản", "user.password_reset": "đặt lại mật khẩu",
  "recall.create": "mở đợt thu hồi", "recall.ack": "ghi nhận khách xác nhận thu hồi", "recall.receive": "nhận lại hàng thu hồi", "recall.close": "đóng đợt thu hồi",
  "wave.create": "tạo đợt lấy hàng", "wave.complete": "hoàn tất đợt lấy hàng", "wave.cancel": "hủy đợt lấy hàng",
};

const TAG_ICON: Record<string, IconName> = { "Hết hạn": "hourglass", "Trễ giao": "truck", "Tạm giữ": "shield", "Thiếu hàng": "box", "Tồn thấp": "trend", "Chờ duyệt": "check", "Chờ nhận": "swap", "Thu hồi": "shield" };

function greeting(now: Date) {
  const h = (now.getUTCHours() + 7) % 24;
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}

export default async function DashboardPage() {
  const user = await requireUser();
  const [d, s] = await Promise.all([getDashboard(user.role), snapshot()]);
  const wh = await workingWarehouse(s);
  const top = d.tasks.slice(0, 4);
  const first = user.name.trim().split(/\s+/).pop() ?? user.name;
  const r = user.role;
  const sumIn = d.days.reduce((n, x) => n + x.inbound, 0);
  const sumOut = d.days.reduce((n, x) => n + x.outbound, 0);
  const quick: { href: string; label: string; sub: string; icon: IconName }[] = [];
  if (can(r, "issue.create")) quick.push({ href: "/app/outbound/so/new", label: "Tạo đơn bán", sub: "Giữ hàng theo FEFO", icon: "out" });
  if (can(r, "po.create")) quick.push({ href: "/app/receiving/po/new", label: "Tạo đơn mua", sub: "Gửi nhà cung cấp", icon: "plus" });
  if (can(r, "receipt.create")) quick.push({ href: "/app/receiving", label: "Nhận hàng", sub: "Lập phiếu nhập", icon: "in" });
  if (can(r, "stock.transfer")) quick.push({ href: "/app/transfers/new", label: "Chuyển kho", sub: "Giữa hai kho", icon: "swap" });
  if (can(r, "count.create")) quick.push({ href: "/app/inventory/counts", label: "Kiểm kê", sub: "Đếm và đối chiếu", icon: "check" });
  quick.push({ href: "/app/scan", label: "Quét mã", sub: "Tìm hàng và lô cần lấy", icon: "search" });
  return (
    <>
      <div className="hello">
        <div>
          <h1>{greeting(d.now)}, {first}</h1>
          <p>{fmtLongDate(d.now.toISOString())} · Cập nhật lúc {fmtTime(d.now.toISOString())} · Kho làm việc: {wh.name}</p>
        </div>
      </div>

      <nav className="quick" aria-label="Làm nhanh">
        {quick.slice(0, 6).map((q) => (
          <Link key={q.href} href={q.href}><i><Icon name={q.icon} /></i><span>{q.label}<small>{q.sub}</small></span></Link>
        ))}
      </nav>

      <div className="grid-kpi">
        <Kpi icon="check" tone={d.kpis.pendingDocs ? "info" : undefined} label="Phiếu chờ duyệt" value={d.kpis.pendingDocs} meta="Đơn mua và phiếu nhập" href="/app/receiving" />
        <Kpi icon="hourglass" tone={d.kpis.expiring ? "warning" : undefined} label={`Lô sắp hết hạn (${d.warnDays} ngày)`} value={d.kpis.expiring} meta="Tính theo lô còn tồn" href="/app/inventory?filter=expiring" />
        <Kpi icon="trend" tone={d.kpis.low ? "warning" : undefined} label="Tồn dưới định mức" value={d.kpis.low} meta="Khả dụng thấp hơn mức tối thiểu" href="/app/reports?tab=low" />
        <Kpi icon="truck" tone={d.kpis.late ? "danger" : undefined} label="Phiếu xuất đang trễ" value={d.kpis.late} meta="Quá hạn giao, chưa giao" href="/app/outbound?tab=issues&filter=late" />
      </div>

      <section className="card focus-card" aria-labelledby="h-todo" data-clear={top.length === 0 ? "" : undefined}>
        <div className="toolbar" style={{ justifyContent: "space-between" }}>
          <div>
            <h2 id="h-todo">Cần xử lý ngay</h2>
            {top.length ? <p className="sub">{d.tasks.length} việc đang chờ bạn. Làm từ trên xuống sẽ tránh được chậm giao hàng.</p> : null}
          </div>
          {d.tasks.length > top.length ? <Link className="link" href="/app/tasks">Xem tất cả {d.tasks.length} việc</Link> : null}
        </div>
        {top.length === 0 ? (
          <Empty title="Bạn đã xử lý hết việc.">Khi có phiếu chờ duyệt, hàng hết hạn hoặc đơn trễ giao, chúng sẽ hiện ở đây.</Empty>
        ) : (
          <ul className="todo">
            {top.map((t) => (
              <li key={t.id}>
                <span className="todo-ico" data-tone={t.tone}><Icon name={TAG_ICON[t.tag] ?? "alert"} /></span>
                <div className="t"><b>{t.title}</b><span>{t.detail}</span></div>
                <Badge tone={TONE[t.tone]}>{t.tag}</Badge>
                <Link className="ws-btn" data-variant={t.tone === "danger" || t.tone === "info" ? undefined : "secondary"} href={t.href}>{t.cta}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="dash-grid">
        <div className="stack">
          <section className="card">
            <div className="toolbar" style={{ justifyContent: "space-between" }}>
              <div>
                <h2>Nhập và xuất 7 ngày qua</h2>
                <p className="sub">Tính theo đơn vị chính của từng sản phẩm.</p>
              </div>
              <div className="legend">
                <span><i style={{ background: "var(--accent)" }} />Nhập {sumIn.toLocaleString("vi-VN")}</span>
                <span><i style={{ background: "var(--info-fg)" }} />Xuất {sumOut.toLocaleString("vi-VN")}</span>
              </div>
            </div>
            <FlowChart days={d.days} />
          </section>
          <section className="card">
            <div className="toolbar" style={{ justifyContent: "space-between" }}>
              <h2>Hoạt động gần đây</h2>
              <Link className="link" href="/app/settings/audit">Xem nhật ký</Link>
            </div>
            <ul className="act">
              {d.activity.map((a) => (
                <li key={a.id}>
                  <time>{fmtTime(a.at)}</time>
                  <span><b>{a.user}</b> {ACTION_LABEL[a.action] ?? a.action} {a.ref}<br /><span className="ws-muted">{fmtAgo(a.at, d.now)}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="stack">
          <section className="card">
            <div className="toolbar" style={{ justifyContent: "space-between" }}>
              <h2>Hạn dùng cần chú ý</h2>
              <Link className="link" href="/app/inventory?filter=expiring">Xem tất cả</Link>
            </div>
            {d.expiringLots.length === 0 ? <p className="sub">Không có lô nào sắp hết hạn.</p> : (
              <ul className="exp-list">
                {d.expiringLots.map((l) => (
                  <li key={l.id}>
                    <Link href={`/app/inventory/${l.id}`}>{l.product}<small>{l.lotNo} · {l.qty.toLocaleString("vi-VN")} · {l.wh}</small></Link>
                    <span className="d" data-tone={l.tone}>{l.days < 0 ? "Quá hạn" : `${l.days} ngày`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card">
            <div className="toolbar" style={{ justifyContent: "space-between" }}>
              <h2>Sức chứa kho</h2>
              <Link className="link" href="/app/warehouses">Sơ đồ kho</Link>
            </div>
            {d.capacity.map((c) => (
              <div key={c.id} className="cap-row">
                <div className="r"><b>{c.name}</b>{c.pct === null ? <span>Chưa khai báo</span> : <span>{c.pct}% · {c.used.toLocaleString("vi-VN")} / {c.total.toLocaleString("vi-VN")}</span>}</div>
                <div className="meter" data-tone={c.pct !== null && c.pct >= 90 ? "danger" : c.pct !== null && c.pct >= 75 ? "warn" : undefined} style={{ ["--p" as string]: `${c.pct ?? 0}%` }} role="img" aria-label={c.pct === null ? "Chưa khai báo sức chứa" : `Đã dùng ${c.pct}%`}><i /></div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
