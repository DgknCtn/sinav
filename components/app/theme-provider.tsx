"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Açık/koyu tema; varsayılan cihaz ayarıdır. `.dark` sınıfı <html> üzerine yazılır. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
