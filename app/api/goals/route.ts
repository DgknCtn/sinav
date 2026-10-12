import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, unauthorized } from "@/lib/auth/api";
import { createGoal, listGoals } from "@/lib/goals/service";

export async function GET() {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  return NextResponse.json({ goals: await listGoals(ctx) });
}

export async function POST(request: NextRequest) {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const r = await createGoal(ctx, await request.json().catch(() => null));
  if (!r.ok) return NextResponse.json({ error: "invalid", message: r.message }, { status: r.status });
  return NextResponse.json({ id: r.id }, { status: 201 });
}
