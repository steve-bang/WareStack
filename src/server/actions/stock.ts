"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { approveCount, cancelCount, saveCount, startCount, submitCount } from "@/domain/commands/counting";
import { importOpeningStock } from "@/domain/commands/opening";
import { transferStock } from "@/domain/commands/transfer";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

const TransferSchema = z.object({
  toWarehouseId: z.string().min(1, "Chọn kho đích."),
  toLocation: z.string().trim().min(1, "Nhập vị trí đích, ví dụ A1-02-3."),
  qty: z.coerce.number({ error: "Số lượng phải là số." }).int("Số lượng phải là số nguyên."),
});

export async function transferLotAction(lotId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = TransferSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Dữ liệu chưa hợp lệ." };
  let no = "";
  const r = await safe(() => withCtx("stock.transfer", (ctx) => { no = transferStock(ctx, { lotId, ...p.data }).no; }));
  revalidatePath("/app", "layout");
  return r.ok ? { ok: true, message: `Đã chuyển hàng (${no}). Lô mới ở vị trí đích đã được tạo hoặc cộng dồn.` } : r;
}

export async function importOpeningAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const file = form.get("file");
  let csv = String(form.get("csv") ?? "");
  if (file instanceof File && file.size > 0) {
    if (file.size > 1_000_000) return { ok: false, error: "Tệp lớn quá 1 MB. Hãy chia nhỏ." };
    csv = await file.text();
  }
  let msg = "";
  const r = await safe(() => withCtx("stock.import", (ctx) => { const s = importOpeningStock(ctx, csv); msg = `Đã nhập ${s.lots} lô, tổng ${s.units.toLocaleString("vi-VN")} đơn vị.`; }));
  revalidatePath("/app", "layout");
  return r.ok ? { ok: true, message: msg } : r;
}

export async function startCountAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const warehouseId = String(form.get("warehouseId") ?? "");
  let id = "";
  const r = await safe(() => withCtx("count.create", (ctx) => { id = startCount(ctx, warehouseId).id; }));
  if (!r.ok) return r;
  revalidatePath("/app/inventory/counts");
  redirect(`/app/inventory/counts/${id}`);
}

export async function saveCountAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const counted: Record<string, number | null> = {};
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("c_")) continue;
    const raw = String(v).trim();
    counted[k.slice(2)] = raw === "" ? null : Number(raw);
    if (raw !== "" && Number.isNaN(counted[k.slice(2)])) return { ok: false, error: "Số đếm phải là số." };
  }
  const submit = form.get("intent") === "submit";
  const r = await safe(() => withCtx("count.create", (ctx) => { saveCount(ctx, id, counted); if (submit) submitCount(ctx, id); }), submit ? "Đã gửi duyệt." : "Đã lưu số đếm.");
  revalidatePath("/app/inventory/counts", "layout");
  return r;
}

export async function approveCountAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("count.approve", (ctx) => approveCount(ctx, id)));
  revalidatePath("/app", "layout");
  return r;
}

export async function cancelCountAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("count.create", (ctx) => cancelCount(ctx, id)));
  revalidatePath("/app/inventory/counts", "layout");
  return r;
}
