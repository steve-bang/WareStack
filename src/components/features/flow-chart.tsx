import type { DayBar } from "@/server/queries/dashboard";

/** Biểu đồ cột nhập và xuất theo ngày. Vẽ bằng SVG ở server, không cần thư viện. */
export function FlowChart({ days }: { days: DayBar[] }) {
  const max = Math.max(10, ...days.flatMap((d) => [d.inbound, d.outbound]));
  const step = Math.ceil(max / 3 / 10) * 10 || 10;
  const top = step * 3;
  const H = 180, Y0 = 20, X0 = 44, W = 590;
  const y = (v: number) => Y0 + H - (v / top) * H;
  const slot = W / days.length;
  return (
    <svg className="chart" viewBox="0 0 640 260" role="img" aria-label="Biểu đồ cột nhập kho và xuất kho 7 ngày gần nhất">
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <line className="grid" x1={X0} y1={y(i * step)} x2={X0 + W} y2={y(i * step)} />
          <text x={X0 - 6} y={y(i * step) + 5} textAnchor="end">{i * step}</text>
        </g>
      ))}
      {days.map((d, i) => {
        const x = X0 + i * slot + slot / 2 - 31;
        return (
          <g key={d.date}>
            <rect className="nhap" x={x} y={y(d.inbound)} width={30} height={Math.max(0, Y0 + H - y(d.inbound))} rx={6}><title>{`Nhập ${d.inbound} ngày ${d.label}`}</title></rect>
            <rect className="xuat" x={x + 34} y={y(d.outbound)} width={30} height={Math.max(0, Y0 + H - y(d.outbound))} rx={6}><title>{`Xuất ${d.outbound} ngày ${d.label}`}</title></rect>
            <text x={x + 32} y={Y0 + H + 22} textAnchor="middle" style={d.isToday ? { fontWeight: 700, fill: "var(--ink)" } : undefined}>{d.isToday ? "Hôm nay" : d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
