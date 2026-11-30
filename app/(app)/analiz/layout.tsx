import { AnalysisTabs } from "@/components/app/analysis-tabs";

export default function AnalysisLayout({ children }: LayoutProps<"/analiz">) {
  return (
    <>
      <AnalysisTabs />
      {children}
    </>
  );
}
