import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { createGoal, listGoals } from "@/lib/goals/service";

export const GET = withErrorHandling("goals_get", async () => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  return NextResponse.json({ goals: await listGoals(ctx) });
});

export const POST = withErrorHandling("goals_post", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const r = await createGoal(ctx, await request.json().catch(() => null));
  if (!r.ok) return NextResponse.json({ error: "invalid", message: r.message }, { status: r.status });
  return NextResponse.json({ id: r.id }, { status: 201 });
});
