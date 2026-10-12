import "server-only";
import { z } from "zod";
import type { ApiContext } from "@/lib/auth/api";
import { track } from "@/lib/telemetry";
import { goalInputSchema } from "./schema";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

const goalActive = z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean()).optional();
type Result = { ok: true; id: string } | { ok: false; status: number; message: string };

export async function listGoals(ctx: Ctx) {
  const { data } = await ctx.supabase
    .from("target_goals")
    .select("*")
    .eq("student_profile_id", ctx.profileId)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function createGoal(ctx: Ctx, raw: unknown): Promise<Result> {
  const parsed = goalInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, status: 400, message: parsed.error.issues[0]?.message ?? "Geçersiz hedef." };
  const { data, error } = await ctx.supabase
    .from("target_goals")
    .insert({ ...parsed.data, student_profile_id: ctx.profileId, is_active: true })
    .select("id")
    .single();
  if (error || !data) return { ok: false, status: 500, message: "Hedef kaydedilemedi." };
  track("goal_created", { score_type: parsed.data.score_type });
  return { ok: true, id: data.id };
}

export async function updateGoal(ctx: Ctx, id: string, raw: unknown): Promise<Result> {
  const parsed = goalInputSchema.partial().extend({ is_active: goalActive }).safeParse(raw);
  if (!parsed.success) return { ok: false, status: 400, message: parsed.error.issues[0]?.message ?? "Geçersiz hedef." };
  const { data, error } = await ctx.supabase
    .from("target_goals")
    .update(parsed.data)
    .eq("id", id)
    .eq("student_profile_id", ctx.profileId)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, status: 500, message: "Hedef güncellenemedi." };
  if (!data) return { ok: false, status: 404, message: "Hedef bulunamadı." };
  return { ok: true, id };
}

export async function deleteGoal(ctx: Ctx, id: string) {
  const { data } = await ctx.supabase
    .from("target_goals")
    .delete()
    .eq("id", id)
    .eq("student_profile_id", ctx.profileId)
    .select("id");
  return (data ?? []).length > 0;
}
