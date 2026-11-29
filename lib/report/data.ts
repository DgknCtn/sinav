import { goalProgress } from "@/lib/analytics/goals";
import { computeInsights, type Insight, type SubjectTarget } from "@/lib/analytics/insights";
import { byDateAsc, subjectResult, subjectStats, type ExamWithSubjects } from "@/lib/analytics/series";
import type { GoalRow } from "@/lib/data/types";
import { round2 } from "@/lib/domain/numbers";
import { SUBJECT_BY_CODE, subjectName, type ExamType } from "@/lib/domain/subjects";
import type { YksDate } from "@/lib/domain/yks-calendar";
import { daysBetween } from "@/lib/domain/yks-calendar";

export type ReportInput = {
  studentName: string;
  today: string;
  yks: YksDate;
  /** Rapor dönemi: son N gün */
  periodDays: number;
  exams: ExamWithSubjects[];
  recommendations: { topic: string; subject_code: string; reason: string; status: string }[];
  goals: GoalRow[];
  targets: SubjectTarget[];
  planWeeks: { week: string; total: number; done: number }[];
};

export type TypeSection = {
  type: ExamType;
  count: number;
  latest: number | null;
  average: number | null;
  best: number | null;
  change: number | null;
  points: { date: string; net: number }[];
  subjects: { name: string; latest: number | null; average: number | null; questions: number }[];
};

export type ReportModel = {
  studentName: string;
  generated: string;
  from: string;
  to: string;
  yks: YksDate & { days: number };
  sections: TypeSection[];
  exams: { date: string; name: string; type: ExamType; net: number | null; rank: number | null; participants: number | null }[];
  focus: { topic: string; subject: string; reason: string }[];
  goals: { title: string; target: number | null; current: number | null; distance: number | null; note: string }[];
  targets: { subject: string; target: number; current: number | null; due: string | null }[];
  plan: { weeks: number; total: number; done: number; rate: number | null };
  insights: Insight[];
};

function shiftDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Veli raporunun içeriği: yalnızca kayıtlı veriden türetilir, tahmin eklemez. */
export function buildReport(input: ReportInput): ReportModel {
  const from = shiftDays(input.today, -input.periodDays);
  const inPeriod = input.exams.filter((e) => e.exam_date >= from && e.exam_date <= input.today).sort(byDateAsc);

  const sections: TypeSection[] = (["TYT", "AYT"] as const)
    .map((type) => {
      const list = inPeriod.filter((e) => e.exam_type === type && e.total_net != null);
      const nets = list.map((e) => e.total_net!);
      const recent = nets.slice(-3);
      return {
        type,
        count: list.length,
        latest: nets.at(-1) ?? null,
        average: recent.length ? round2(recent.reduce((a, b) => a + b, 0) / recent.length) : null,
        best: nets.length ? Math.max(...nets) : null,
        change: nets.length >= 2 ? round2(nets.at(-1)! - nets[0]) : null,
        points: list.map((e) => ({ date: e.exam_date, net: e.total_net! })),
        subjects: subjectStats(list, type)
          .filter((s) => s.parent === null && s.latest != null)
          .map((s) => ({ name: s.name, latest: s.latest, average: s.average, questions: s.questionCount })),
      };
    })
    .filter((s) => s.count > 0);

  const total = input.planWeeks.reduce((a, w) => a + w.total, 0);
  const done = input.planWeeks.reduce((a, w) => a + w.done, 0);

  return {
    studentName: input.studentName,
    generated: input.today,
    from,
    to: input.today,
    yks: { ...input.yks, days: Math.max(0, daysBetween(input.today, input.yks.date)) },
    sections,
    exams: [...inPeriod]
      .reverse()
      .slice(0, 12)
      .map((e) => ({ date: e.exam_date, name: e.exam_name, type: e.exam_type, net: e.total_net, rank: e.rank_general, participants: e.participants_general })),
    focus: input.recommendations
      .filter((r) => r.status === "pending")
      .slice(0, 5)
      .map((r) => ({ topic: r.topic, subject: subjectName(r.subject_code), reason: r.reason })),
    goals: input.goals
      .filter((g) => g.is_active)
      .map((g) => {
        const p = goalProgress(g, input.exams);
        return {
          title: `${g.university_name} · ${g.program_name}${g.score_type ? ` (${g.score_type})` : ""}`,
          target: g.target_rank,
          current: p.latest?.osymRank ?? null,
          distance: p.distance,
          note: p.note,
        };
      }),
    targets: input.targets.map((t) => {
      const type = SUBJECT_BY_CODE.get(t.subject_code)?.examType;
      const latest = input.exams
        .filter((e) => e.exam_type === type)
        .sort(byDateAsc)
        .map((e) => subjectResult(e, t.subject_code)?.net)
        .filter((v): v is number => v != null)
        .at(-1);
      return { subject: `${type} ${subjectName(t.subject_code)}`, target: t.target_net, current: latest ?? null, due: t.due_date };
    }),
    plan: { weeks: input.planWeeks.length, total, done, rate: total ? Math.round((done / total) * 100) : null },
    insights: (["TYT", "AYT"] as const)
      .flatMap((t) =>
        computeInsights(input.exams, t, {
          today: input.today,
          targets: input.targets.filter((x) => SUBJECT_BY_CODE.get(x.subject_code)?.examType === t),
        }),
      )
      .slice(0, 5),
  };
}
