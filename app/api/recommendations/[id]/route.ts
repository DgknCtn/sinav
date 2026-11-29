import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, getApiContext, isUuid, notFound, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { setRecommendationStatus } from "@/lib/topics/service";

const bodySchema = z.object({
  status: z.enum(["pending", "completed", "postponed"]),
  priority: z.number().min(0).max(5).optional(),
});

export const PATCH = withErrorHandling("recommendations_id_patch", async (request: NextRequest, { params }: RouteContext<"/api/recommendations/[id]">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest("Geçersiz istek gövdesi.");
  const ok = await setRecommendationStatus(ctx, id, body.data.status, body.data.priority);
  return ok ? NextResponse.json({ id, status: body.data.status }) : notFound();
});
