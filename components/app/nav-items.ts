import {
  BookOpenIcon,
  CalendarCheckIcon,
  ChartNoAxesColumnIcon,
  FileDownIcon,
  HouseIcon,
  ListChecksIcon,
  ListIcon,
  PlusIcon,
  SettingsIcon,
  TargetIcon,
} from "lucide-react";

/** Ana sekmeler: telefonda alt menü, masaüstünde üst menü. "Ekle" ortadaki belirgin eylemdir. */
export const PRIMARY_NAV = [
  { href: "/", label: "Özet", icon: HouseIcon },
  { href: "/exams", label: "Sınavlar", icon: ListIcon },
  { href: "/import", label: "Sınav ekle", icon: PlusIcon, action: true },
  { href: "/plan", label: "Plan", icon: CalendarCheckIcon },
] as const;

/** Analiz bölümünün sekmeleri (konular, dersler, hedefler tek yerde). */
export const ANALYSIS_NAV = [
  { href: "/analiz/konular", label: "Konular", icon: ListChecksIcon },
  { href: "/analiz/dersler", label: "Dersler", icon: BookOpenIcon },
  { href: "/analiz/hedefler", label: "Hedefler", icon: TargetIcon },
] as const;

/** "Daha fazla" panelindeki diğer bağlantılar. */
export const MORE_NAV = [
  { href: "/api/reports?days=30", label: "Veli raporu (PDF)", icon: FileDownIcon, download: true },
  { href: "/settings", label: "Ayarlar", icon: SettingsIcon },
] as const;

export const ANALYSIS_ICON = ChartNoAxesColumnIcon;

export function isActive(pathname: string | null, href: string) {
  if (pathname == null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
