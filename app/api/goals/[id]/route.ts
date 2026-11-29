import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, isUuid, notFound, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { deleteGoal, updateGoal } from "@/lib/goals/service";

export const PATCH = withErrorHandling("goals_id_patch", async (request: NextRequest, { params }: RouteContext<"/api/goals/[id]">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const r = await updateGoal(ctx, id, await request.json().catch(() => null));
  if (!r.ok) return NextResponse.json({ error: "invalid", message: r.message }, { status: r.status });
  return NextResponse.json({ id });
});

export const DELETE = withErrorHandling("goals_id_delete", async (_req: NextRequest, { params }: RouteContext<"/api/goals/[id]">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  return (await deleteGoal(ctx, id)) ? new NextResponse(null, { status: 204 }) : notFound();
});
