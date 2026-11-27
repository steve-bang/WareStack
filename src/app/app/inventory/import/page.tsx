import type { Metadata } from "next";
import { ImportForm } from "@/components/features/stock-forms";
import { Card, DocHeader } from "@/components/ui/page";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Nhập tồn đầu" };

export default async function ImportPage() {
  await requirePageAccess("stock.import");
  const s = await snapshot();
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: "Nhập tồn đầu" }]} title="Nhập tồn đầu từ Excel"
        actions={<a className="ws-btn" data-variant="secondary" href="/api/templates/opening">Tải tệp mẫu</a>} />
      <div className="cols">
        <Card title="Dữ liệu tồn đầu"><ImportForm /></Card>
        <Card title="Cách nhập" sub="Mỗi dòng là một lô hàng, 6 cột theo thứ tự:">
          <ol className="stack" style={{ margin: 0, paddingLeft: 20 }}>
            <li><b>sku</b>: mã sản phẩm đã có trong Danh mục.</li>
            <li><b>so_lo</b>: số lô in trên bao bì.</li>
            <li><b>han_dung</b>: dd/mm/yyyy. Bắt buộc với hàng quản lý theo hạn dùng.</li>
            <li><b>so_luong</b>: số nguyên lớn hơn 0.</li>
            <li><b>ma_kho</b>: {s.db.warehouses.map((w) => w.code).join(", ")}.</li>
            <li><b>vi_tri</b>: ví dụ A1-02-3. Để trống thì xếp vào CHUA-XEP.</li>
          </ol>
          <p className="ws-muted">Nếu có dòng lỗi, hệ thống không nhập dòng nào và chỉ rõ từng lỗi để bạn sửa rồi nhập lại. Tồn đầu chỉ dùng cho lô mới; hàng nhập sau đó đi qua phiếu nhập kho.</p>
        </Card>
      </div>
    </>
  );
}
