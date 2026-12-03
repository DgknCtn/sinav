import type { Metadata } from "next";
import { Suspense } from "react";
import { KeyboardIcon } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { UploadForm } from "@/components/import/upload-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ImportSteps } from "@/components/import/import-steps";
import { PendingImports } from "@/components/import/pending-imports";
import { startManualImportAction } from "@/lib/import/actions";

export const metadata: Metadata = { title: "Yeni Sınav Ekle" };

export default function ImportPage() {
  return (
    <>
      <PageHeader
        title="Yeni Sınav Ekle"
        description="Edesis'ten indirdiğiniz sonuç PDF'ini yükleyin; çıkarılan değerleri kaydetmeden önce kontrol edeceksiniz."
      />
      <Suspense fallback={null}>
        <div className="mb-6 empty:hidden">
          <PendingImports />
        </div>
      </Suspense>
      <ImportSteps current={1} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader>
            <CardTitle>PDF yükle</CardTitle>
            <CardDescription>
              Dosya içeriği yalnızca bu uygulamanın sunucusunda okunur, üçüncü taraf servislere gönderilmez.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UploadForm />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyboardIcon className="size-4" aria-hidden /> Elle giriş
            </CardTitle>
            <CardDescription>
              PDF okunamıyorsa ya da elinizde yalnızca sonuç kâğıdı varsa sonuçları elle girebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <form action={startManualImportAction}>
              <input type="hidden" name="exam_type" value="TYT" />
              <Button type="submit" variant="outline">TYT gir</Button>
            </form>
            <form action={startManualImportAction}>
              <input type="hidden" name="exam_type" value="AYT" />
              <Button type="submit" variant="outline">AYT gir</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
