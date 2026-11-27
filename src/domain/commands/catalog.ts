import { DomainError } from "../errors";
import { can } from "../permissions";
import type { Customer, Product, Supplier } from "../types";
import { assertCan, audit, mustFind, newId, type Ctx } from "./context";

export interface ProductInput {
  sku: string;
  name: string;
  categoryId: string;
  unit: string;
  subUnit?: string | null;
  perUnit?: number;
  barcode?: string;
  minStock: number;
  trackExpiry: boolean;
  cost?: number;
}

function check(ctx: Ctx, input: ProductInput, selfId?: string): void {
  mustFind(ctx.db.categories, input.categoryId, "nhóm hàng");
  const sku = input.sku.trim().toUpperCase();
  if (!sku) throw new DomainError("Nhập mã SKU.");
  if (ctx.db.products.some((p) => p.sku === sku && p.id !== selfId)) throw new DomainError(`SKU ${sku} đã tồn tại. Chọn mã khác.`, "conflict");
  if (!input.name.trim()) throw new DomainError("Nhập tên sản phẩm.");
  if (!input.unit.trim()) throw new DomainError("Nhập đơn vị tính.");
  if (!Number.isInteger(input.minStock) || input.minStock < 0) throw new DomainError("Mức tồn tối thiểu phải là số nguyên không âm.");
}

export function createProduct(ctx: Ctx, input: ProductInput): Product {
  assertCan(ctx, "catalog.manage");
  check(ctx, input);
  const product: Product = {
    id: newId("pr"), sku: input.sku.trim().toUpperCase(), name: input.name.trim(), categoryId: input.categoryId, unit: input.unit.trim(),
    subUnit: input.subUnit?.trim() || null, perUnit: input.subUnit?.trim() ? Math.max(1, input.perUnit ?? 1) : 1, barcode: input.barcode?.trim() ?? "",
    minStock: input.minStock, trackExpiry: input.trackExpiry, cost: 0, status: "active",
  };
  if (input.cost !== undefined && can(ctx.actor.role, "cost.edit")) product.cost = input.cost;
  ctx.db.products.push(product);
  audit(ctx, "product.create", product.sku, `Thêm sản phẩm ${product.name}`);
  return product;
}

export function updateProduct(ctx: Ctx, id: string, input: ProductInput): Product {
  assertCan(ctx, "catalog.manage");
  const p = mustFind(ctx.db.products, id, "sản phẩm");
  check(ctx, input, id);
  p.sku = input.sku.trim().toUpperCase();
  p.name = input.name.trim();
  p.categoryId = input.categoryId;
  p.unit = input.unit.trim();
  p.subUnit = input.subUnit?.trim() || null;
  p.perUnit = p.subUnit ? Math.max(1, input.perUnit ?? 1) : 1;
  p.barcode = input.barcode?.trim() ?? "";
  p.minStock = input.minStock;
  p.trackExpiry = input.trackExpiry;
  if (input.cost !== undefined && input.cost !== p.cost) {
    assertCan(ctx, "cost.edit");
    p.cost = input.cost;
  }
  audit(ctx, "product.update", p.sku, "Sửa thông tin sản phẩm");
  return p;
}

export function setProductStatus(ctx: Ctx, id: string, status: "active" | "stopped"): Product {
  assertCan(ctx, "catalog.manage");
  const p = mustFind(ctx.db.products, id, "sản phẩm");
  if (status === "stopped") {
    const onHand = ctx.db.lots.filter((l) => l.productId === id).reduce((s, l) => s + l.onHand, 0);
    if (onHand > 0) throw new DomainError(`${p.sku} còn tồn ${onHand} ${p.unit}. Xuất hết hoặc hủy trước khi ngừng kinh doanh.`, "conflict");
  }
  p.status = status;
  audit(ctx, "product.status", p.sku, status === "stopped" ? "Ngừng kinh doanh" : "Bán lại");
  return p;
}

export interface PartnerInput {
  name: string;
  contact: string;
  phone: string;
}

export function createSupplier(ctx: Ctx, input: PartnerInput & { email?: string; taxCode?: string; paymentTermDays?: number }): Supplier {
  assertCan(ctx, "partner.manage");
  if (!input.name.trim()) throw new DomainError("Nhập tên nhà cung cấp.");
  const s: Supplier = {
    id: newId("sp"), name: input.name.trim(), contact: input.contact.trim(), phone: input.phone.trim(), email: input.email?.trim() ?? "",
    taxCode: input.taxCode?.trim() ?? "", paymentTermDays: input.paymentTermDays ?? 30,
  };
  ctx.db.suppliers.push(s);
  audit(ctx, "supplier.create", s.name, "Thêm nhà cung cấp");
  return s;
}

export function createCustomer(ctx: Ctx, input: PartnerInput & { address?: string }): Customer {
  assertCan(ctx, "partner.manage");
  if (!input.name.trim()) throw new DomainError("Nhập tên khách hàng.");
  const c: Customer = { id: newId("cu"), name: input.name.trim(), contact: input.contact.trim(), phone: input.phone.trim(), address: input.address?.trim() ?? "" };
  ctx.db.customers.push(c);
  audit(ctx, "customer.create", c.name, "Thêm khách hàng");
  return c;
}
