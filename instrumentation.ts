import type { Instrumentation } from "next";

/**
 * Sunucuda yakalanan tüm hatalar tek biçimde loglanır (Vercel loglarında aranabilir).
 * İstek gövdesi ve başlıkları yazılmaz: kişisel veri ve oturum bilgisi sızmasın.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const e = err as { message?: unknown; digest?: unknown; name?: unknown };
  console.error(
    JSON.stringify({
      type: "error",
      event: "request_error",
      name: typeof e?.name === "string" ? e.name : null,
      message: typeof e?.message === "string" ? e.message.slice(0, 300) : String(err).slice(0, 300),
      digest: typeof e?.digest === "string" ? e.digest : null,
      method: request.method,
      path: request.path.split("?")[0],
      route: context.routePath,
      routeType: context.routeType,
      at: new Date().toISOString(),
    }),
  );
};
