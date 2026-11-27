"use server";

import { revalidatePath } from "next/cache";
import { deleteRowSpec, saveRowSpec } from "@/domain/commands/layout";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function saveRowSpecAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("layout.manage", (ctx) => {
    saveRowSpec(ctx, { warehouseId: String(form.get("warehouseId") ?? ""), row: String(form.get("row") ?? ""), shelves: Number(form.get("shelves")), levels: Number(form.get("levels")), slotCapacity: Number(form.get("slotCapacity")) });
  }), "Đã lưu cấu hình dãy kệ.");
  revalidatePath("/app/warehouses");
  return r;
}

export async function deleteRowSpecAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("layout.manage", (ctx) => deleteRowSpec(ctx, id)));
  revalidatePath("/app/warehouses");
  return r;
}
