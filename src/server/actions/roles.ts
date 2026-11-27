"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createRole, deleteRole, updateRole } from "@/domain/commands/roles";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

const perms = (form: FormData) => form.getAll("perm").map(String);

export async function createRoleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("settings.manage", (ctx) => { createRole(ctx, String(form.get("name") ?? ""), perms(form)); }));
  if (!r.ok) return r;
  revalidatePath("/app", "layout");
  redirect("/app/settings/permissions");
}

export async function updateRoleAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("settings.manage", (ctx) => updateRole(ctx, id, String(form.get("name") ?? ""), perms(form))), "Đã lưu vai trò. Quyền mới áp dụng ngay cho mọi người đang giữ vai trò này.");
  revalidatePath("/app", "layout");
  return r;
}

export async function deleteRoleAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("settings.manage", (ctx) => deleteRole(ctx, id)));
  if (!r.ok) return r;
  revalidatePath("/app", "layout");
  redirect("/app/settings/permissions");
}
