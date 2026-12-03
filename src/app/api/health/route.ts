import { NextResponse } from "next/server";
import { operatorStore } from "@/server/db/current";

export const dynamic = "force-dynamic";

/** Dùng cho load balancer và Docker healthcheck. Không cần đăng nhập, không lộ dữ liệu. */
export async function GET() {
  try {
    await (await operatorStore()).read();
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
