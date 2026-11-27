"use client";

import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { LinkButton } from "@/components/ui/button";
import { saveProductAction } from "@/server/actions/catalog";
import type { Category, Product } from "@/domain/types";

export function ProductForm({ product, categories, canCost }: { product?: Product; categories: Category[]; canCost: boolean }) {
  const action = saveProductAction.bind(null, product?.id ?? null);
  return (
    <ActionForm action={action}>
      <section className="sect">
        <div><h2>Thông tin chung</h2><p>Mã SKU là duy nhất trong công ty và hiện trên mọi chứng từ.</p></div>
        <div className="fields">
          <div className="row2">
            <Field label="Mã SKU"><input className="input" name="sku" defaultValue={product?.sku} placeholder="SKU-1200" required /></Field>
            <Field label="Mã vạch"><input className="input" name="barcode" defaultValue={product?.barcode} inputMode="numeric" /></Field>
          </div>
          <Field label="Tên sản phẩm"><input className="input" name="name" defaultValue={product?.name} required /></Field>
          <Field label="Nhóm hàng">
            <select className="sel-native" name="categoryId" defaultValue={product?.categoryId ?? ""} required>
              <option value="" disabled>Chọn nhóm hàng</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        </div>
      </section>
      <section className="sect">
        <div><h2>Đơn vị tính</h2><p>Tồn hiển thị theo đơn vị chính. Nếu bán lẻ theo đơn vị nhỏ, nhập quy đổi.</p></div>
        <div className="fields">
          <div className="row2">
            <Field label="Đơn vị chính"><input className="input" name="unit" defaultValue={product?.unit} placeholder="Thùng" required /></Field>
            <Field label="Đơn vị nhỏ (nếu có)"><input className="input" name="subUnit" defaultValue={product?.subUnit ?? ""} placeholder="Hộp" /></Field>
          </div>
          <Field label="Số đơn vị nhỏ trong 1 đơn vị chính"><input className="input" name="perUnit" type="number" min={1} defaultValue={product?.perUnit ?? 1} /></Field>
        </div>
      </section>
      <section className="sect">
        <div><h2>Tồn kho và hạn dùng</h2><p>Sản phẩm theo dõi hạn dùng bắt buộc nhập lô và hạn khi nhận hàng.</p></div>
        <div className="fields">
          <Field label="Mức tồn tối thiểu" hint="Khả dụng thấp hơn mức này sẽ báo ở Việc cần xử lý."><input className="input" name="minStock" type="number" min={0} defaultValue={product?.minStock ?? 0} required /></Field>
          <label className="row-gap"><input type="checkbox" name="trackExpiry" defaultChecked={product?.trackExpiry ?? true} /> <span><b>Theo dõi lô và hạn dùng</b><br /><span className="ws-muted">Hàng hết hạn tự loại khỏi tồn khả dụng.</span></span></label>
          {canCost ? (
            <Field label="Giá vốn (₫ mỗi đơn vị chính)" hint="Chỉ người có quyền xem giá vốn thấy mục này."><input className="input" name="cost" type="number" min={0} defaultValue={product?.cost ?? ""} /></Field>
          ) : null}
        </div>
      </section>
      <div className="row-gap" style={{ justifyContent: "flex-end" }}>
        <LinkButton variant="secondary" href={product ? `/app/products/${product.id}` : "/app/products"}>Hủy</LinkButton>
        <SubmitButton>{product ? "Lưu thay đổi" : "Thêm sản phẩm"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
