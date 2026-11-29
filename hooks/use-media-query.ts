"use client";

import { useSyncExternalStore } from "react";

/** CSS medya sorgusunu izler; sunucuda ve ilk hidrasyonda `fallback` döner. */
export function useMediaQuery(query: string, fallback = false) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

/** Telefon genişliği (Tailwind `sm` altı). */
export const useIsCompact = () => useMediaQuery("(max-width: 639px)");
/** Dokunmatik birincil işaretçi: üzerine gelme (hover) yoktur. */
export const useCoarsePointer = () => useMediaQuery("(pointer: coarse)");
