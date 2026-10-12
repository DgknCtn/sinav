"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import type { Issue } from "@/lib/parser/validate";
import { deleteExam, refreshRecommendations, updateExam } from "./service";

export type UpdateExamState = { message?: string; issues?: Issue[] } | undefined;

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

export async function updateExamAction(input: { examId: string; draft: unknown; reason: string }): Promise<UpdateExamState> {
  const c = await ctx();
  const result = await updateExam(c, input.examId, input.draft, input.reason);
  if (!result.ok) return { message: result.message, issues: result.issues };
  if (result.changed) {
    await refreshRecommendations(c);
    revalidatePath("/", "layout");
    redirect(`/exams/${input.examId}?updated=1`);
  }
  redirect(`/exams/${input.examId}`);
}

const deleteSchema = z.object({
  examId: z.uuid(),
  deletePdf: z.enum(["on"]).optional(),
});

export async function deleteExamAction(formData: FormData) {
  const parsed = deleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("Geçersiz istek.");
  await deleteExam(await ctx(), parsed.data.examId, Boolean(parsed.data.deletePdf));
  revalidatePath("/", "layout");
  redirect("/exams?deleted=1");
}
