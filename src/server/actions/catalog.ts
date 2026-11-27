"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createCustomer, createProduct, createSupplier, setProductStatus, updateProduct } from "@/domain/commands/catalog";
import { disposeLot, setQualityHold } from "@/domain/commands/stock";
import { updatePolicy } from "@/domain/commands/policy";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

const int = (label: string) => z.coerce.number({ error: `${label} phải là số.` }).int(`${label} phải là số nguyên.`).min(0, `${label} không được âm.`);

const ProductSchema = z.object({
  sku: z.string().trim().min(1, "Nhập mã SKU."),
  name: z.string().trim().min(1, "Nhập tên sản phẩm."),
  categoryId: z.string().min(1, "Chọn nhóm hàng."),
  unit: z.string().trim().min(1, "Nhập đơn vị tính."),
  subUnit: z.string().trim().optional(),
  perUnit: int("Số đơn vị nhỏ").optional(),
  barcode: z.string().trim().optional(),
  minStock: int("Mức tồn tối thiểu"),
  trackExpiry: z.preprocess((v) => v === "on", z.boolean()),
  cost: z.preprocess((v) => (v === "" || v == null ? undefined : v), int("Giá vốn").optional()),
});

function firstError(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Dữ liệu chưa hợp lệ.";
}

export async function saveProductAction(id: string | null, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = ProductSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  let newId = id;
  const result = await safe(async () => {
    const p = await withCtx("catalog.manage", (ctx) => (id ? updateProduct(ctx, id, parsed.data) : createProduct(ctx, parsed.data)));
    newId = p.id;
  });
  if (!result.ok) return result;
  revalidatePath("/app/products");
  redirect(`/app/products/${newId}`);
}

export async function toggleProductAction(id: string, status: "active" | "stopped"): Promise<ActionResult> {
  const r = await safe(() => withCtx("catalog.manage", (ctx) => void setProductStatus(ctx, id, status)));
  revalidatePath("/app/products");
  return r;
}

const PartnerSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên."),
  contact: z.string().trim().default(""),
  phone: z.string().trim().default(""),
  extra: z.string().trim().optional(),
});

export async function addSupplierAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = PartnerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const r = await safe(() => withCtx("partner.manage", (ctx) => void createSupplier(ctx, { ...parsed.data, email: parsed.data.extra })), "Đã thêm nhà cung cấp.");
  revalidatePath("/app/suppliers");
  return r;
}

export async function addCustomerAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = PartnerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const r = await safe(() => withCtx("partner.manage", (ctx) => void createCustomer(ctx, { ...parsed.data, address: parsed.data.extra })), "Đã thêm khách hàng.");
  revalidatePath("/app/customers");
  return r;
}

const DisposeSchema = z.object({ qty: int("Số lượng hủy"), reason: z.string().trim().min(1, "Nhập lý do hủy.") });

export async function disposeLotAction(lotId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = DisposeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const r = await safe(() => withCtx("stock.dispose", (ctx) => disposeLot(ctx, lotId, parsed.data.qty, parsed.data.reason)), "Đã hủy hàng, tồn kho đã giảm.");
  revalidatePath("/app", "layout");
  return r;
}

export async function holdLotAction(lotId: string, hold: boolean, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const reason = String(form.get("reason") ?? "");
  const r = await safe(() => withCtx("stock.dispose", (ctx) => setQualityHold(ctx, lotId, hold, reason)), hold ? "Đã tạm giữ lô." : "Đã bỏ tạm giữ.");
  revalidatePath("/app", "layout");
  return r;
}

const PolicySchema = z.object({
  poThreshold: int("Ngưỡng duyệt"),
  poApprovalEnabled: z.preprocess((v) => v === "on", z.boolean()),
  receiptApprovalEnabled: z.preprocess((v) => v === "on", z.boolean()),
  expiryWarnDays: int("Số ngày cảnh báo"),
});

export async function savePolicyAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = PolicySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const r = await safe(() => withCtx("settings.manage", (ctx) => void updatePolicy(ctx, parsed.data)), "Đã lưu chính sách. Áp dụng cho toàn công ty từ bây giờ.");
  revalidatePath("/app", "layout");
  return r;
}
