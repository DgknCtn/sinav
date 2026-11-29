"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import type { Issue } from "@/lib/parser/validate";
import { manualDraft } from "./manual";
import { cancelImport, confirmImport, createManualImport } from "./service";

async function ctx() {
  const { supabase, userId, profile } = await requireProfile();
  return { supabase, userId, profileId: profile.id };
}

export type ConfirmActionState = { message?: string; issues?: Issue[]; needsDuplicateConsent?: boolean } | undefined;

export async function confirmImportAction(input: {
  importId: string;
  draft: unknown;
  historyRows: number[];
  upgradeExamId: string | null;
  allowDuplicate: boolean;
}): Promise<ConfirmActionState> {
  const c = await ctx();
  const result = await confirmImport(c, input.importId, {
    draft: input.draft,
    options: { historyRows: input.historyRows, upgradeExamId: input.upgradeExamId },
    allowDuplicate: input.allowDuplicate,
  });
  if (!result.ok) {
    return { message: result.message, issues: result.issues, needsDuplicateConsent: result.needsDuplicateConsent === true };
  }
  revalidatePath("/", "layout");
  redirect(`/exams/${result.examId}?saved=1`);
}

export async function cancelImportAction(importId: string) {
  const c = await ctx();
  await cancelImport(c, importId);
  redirect("/import");
}

export async function startManualImportAction(formData: FormData) {
  const type = formData.get("exam_type") === "AYT" ? "AYT" : "TYT";
  const c = await ctx();
  const result = await createManualImport(c, manualDraft(type));
  if (!result.ok) throw new Error(result.message);
  redirect(`/import/${result.importId}`);
}
