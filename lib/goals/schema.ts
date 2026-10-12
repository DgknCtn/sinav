import { z } from "zod";
import { SCORE_TYPES } from "@/lib/domain/subjects";

const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : typeof v === "string" ? Number(v.replace(/\./g, "")) : v),
    z.number().int().min(min).max(max).nullable(),
  );

export const goalInputSchema = z.object({
  university_name: z.string().trim().min(1, "Üniversite adı gerekli.").max(160),
  program_name: z.string().trim().min(1, "Bölüm / program gerekli.").max(160),
  score_type: z.preprocess((v) => (v === "" ? null : v), z.enum(SCORE_TYPES).nullable()),
  target_rank: optionalInt(1, 5_000_000),
  exam_year: optionalInt(2020, 2100),
});

export type GoalInput = z.infer<typeof goalInputSchema>;
