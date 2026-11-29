/**
 * Ürün olayları (PRD §13.3). Kişisel veri, PDF metni veya kimlik bilgisi içermez;
 * yalnızca olay adı ve sayısal/teknik nitelikler loglanır.
 */
export type ProductEvent =
  | "login_succeeded"
  | "exam_pdf_uploaded"
  | "exam_pdf_parse_succeeded"
  | "exam_pdf_parse_failed"
  | "exam_import_confirmed"
  | "exam_import_corrected"
  | "exam_viewed"
  | "exam_comparison_created"
  | "analytics_dashboard_viewed"
  | "goal_created"
  | "recommendation_viewed"
  | "recommendation_completed"
  | "report_downloaded";

export function track(event: ProductEvent, props: Record<string, string | number | boolean | null> = {}) {
  if (process.env.NODE_ENV === "test") return;
  console.info(JSON.stringify({ type: "event", event, ...props, at: new Date().toISOString() }));
}

/**
 * Yutulan ya da kullanıcıya genel mesajla dönen hataların teknik kaydı.
 * Yalnızca hata kodu/mesajı yazılır; istek gövdesi veya kişisel veri loglanmaz.
 */
export function logError(event: string, error: unknown, props: Record<string, string | number | boolean | null> = {}) {
  if (process.env.NODE_ENV === "test") return;
  const e = error as { code?: unknown; message?: unknown; name?: unknown } | null;
  console.error(
    JSON.stringify({
      type: "error",
      event,
      code: typeof e?.code === "string" ? e.code : null,
      name: typeof e?.name === "string" ? e.name : null,
      message: typeof e?.message === "string" ? e.message.slice(0, 300) : String(error).slice(0, 300),
      ...props,
      at: new Date().toISOString(),
    }),
  );
}
