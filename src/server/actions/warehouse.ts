"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { WH_COOKIE } from "@/lib/warehouse";
import { requireUser } from "@/server/auth/current-user";
import { currentStore } from "@/server/db/current";

/** Chọn kho đang làm việc: trang Kho, Bàn giao ca, Chuyển kho và các form dùng kho này làm mặc định. */
export async function setWarehouseAction(id: string): Promise<void> {
  await requireUser();
  const db = await (await currentStore()).read();
  if (!db.warehouses.some((w) => w.id === id)) return;
  (await cookies()).set(WH_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/app", "layout");
}
