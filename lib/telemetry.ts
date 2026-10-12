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
  | "recommendation_completed";

export function track(event: ProductEvent, props: Record<string, string | number | boolean | null> = {}) {
  if (process.env.NODE_ENV === "test") return;
  console.info(JSON.stringify({ type: "event", event, ...props, at: new Date().toISOString() }));
}
