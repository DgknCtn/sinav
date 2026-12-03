import { NextResponse, type NextRequest } from "next/server";
import { badRequest, getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { deviceLabel, subscriptionSchema, unsubscribeSchema } from "@/lib/notify/subscriptions";

/** Bu cihazı bildirimlere kaydeder (aynı uç adresi tekrar gelirse güncellenir). */
export const POST = withErrorHandling("push_subscribe", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const parsed = subscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Bildirim aboneliği geçersiz.");
  const { endpoint, keys, label } = parsed.data;
  const { error } = await ctx.supabase.from("push_subscriptions").upsert(
    {
      owner_user_id: ctx.userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      device_label: label || deviceLabel(request.headers.get("user-agent")),
    },
    { onConflict: "endpoint" },
  );
  if (error) throw error;
  return NextResponse.json({ ok: true }, { status: 201 });
});

/** Bu cihazın aboneliğini siler. */
export const DELETE = withErrorHandling("push_unsubscribe", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const parsed = unsubscribeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Bildirim aboneliği geçersiz.");
  const { error } = await ctx.supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  if (error) throw error;
  return NextResponse.json({ ok: true });
});
