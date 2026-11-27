import { NextResponse } from "next/server";
import { getStore } from "@/server/db/store";

export const dynamic = "force-dynamic";

/** Dùng cho load balancer và Docker healthcheck. Không cần đăng nhập, không lộ dữ liệu. */
export async function GET() {
  try {
    await getStore().read();
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
