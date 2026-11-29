import { z } from "zod";
import { SUBJECT_BY_CODE } from "@/lib/domain/subjects";

const trNumber = z.preprocess(
  (v) => (typeof v === "string" ? Number(v.trim().replace(",", ".")) : v),
  z.number({ message: "Hedef net bir sayı olmalı." }).min(0.25, "Hedef net en az 0,25 olmalı.").max(120, "Hedef net en fazla 120 olabilir."),
);

export const subjectTargetSchema = z.object({
  subject_code: z.string().refine((c) => SUBJECT_BY_CODE.has(c), "Geçerli bir ders seçin."),
  target_net: trNumber,
  due_date: z.preprocess((v) => (v === "" || v == null ? null : v), z.iso.date("Geçerli bir tarih girin.").nullable()),
});

export type SubjectTargetInput = z.infer<typeof subjectTargetSchema>;
