import {
  BookOpenIcon,
  FileUpIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  ListIcon,
  TargetIcon,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Genel Bakış", icon: LayoutDashboardIcon },
  { href: "/exams", label: "Sınavlarım", icon: ListIcon },
  { href: "/subjects", label: "Ders Analizi", icon: BookOpenIcon },
  { href: "/topics", label: "Konular", icon: ListChecksIcon },
  { href: "/goals", label: "Hedefler", icon: TargetIcon },
  { href: "/import", label: "Yeni Sınav Ekle", icon: FileUpIcon },
] as const;
