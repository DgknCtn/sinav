import { NextResponse } from "next/server";
import { exportAllData } from "@/lib/account/service";
import { getApiContext, unauthorized } from "@/lib/auth/api";

/** GET /api/export — tüm verilerin JSON dökümü (dosya olarak indirilir). */
export async function GET() {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const data = await exportAllData(ctx);
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="sinav-takip-${date}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
