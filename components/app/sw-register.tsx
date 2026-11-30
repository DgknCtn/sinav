"use client";

import { useEffect } from "react";

/** Service worker yalnızca üretimde kaydedilir (geliştirmede önbellek, anlık yenilemeyi bozar). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
