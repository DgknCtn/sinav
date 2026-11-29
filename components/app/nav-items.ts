import {
  BookOpenIcon,
  CalendarCheckIcon,
  FileUpIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  ListIcon,
  SettingsIcon,
  TargetIcon,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Genel Bakış", short: "Özet", icon: LayoutDashboardIcon, mobile: "bar" },
  { href: "/exams", label: "Sınavlarım", short: "Sınavlar", icon: ListIcon, mobile: "bar" },
  { href: "/import", label: "Yeni Sınav Ekle", short: "Ekle", icon: FileUpIcon, mobile: "action" },
  { href: "/plan", label: "Haftalık Plan", short: "Plan", icon: CalendarCheckIcon, mobile: "bar" },
  { href: "/topics", label: "Konular", short: "Konular", icon: ListChecksIcon, mobile: "more" },
  { href: "/subjects", label: "Ders Analizi", short: "Dersler", icon: BookOpenIcon, mobile: "more" },
  { href: "/goals", label: "Hedefler", short: "Hedefler", icon: TargetIcon, mobile: "more" },
  { href: "/settings", label: "Ayarlar", short: "Ayarlar", icon: SettingsIcon, mobile: "more" },
] as const;

export type NavItem = (typeof NAV_ITEMS)[number];

export function isActive(pathname: string | null, href: string) {
  if (pathname == null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
