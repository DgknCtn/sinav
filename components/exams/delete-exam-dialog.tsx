"use client";

import { useActionState } from "react";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteExamAction } from "@/lib/exams/actions";

/** Sınav silme: adı gösteren onay penceresi; PDF'i silmek ayrıca seçilir (varsayılan: korunur). */
export function DeleteExamDialog({ examId, examName, hasPdf }: { examId: string; examName: string; hasPdf: boolean }) {
  const [state, action, pending] = useActionState(deleteExamAction, undefined);
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        <Trash2Icon aria-hidden /> Sınavı sil
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>“{examName}” silinsin mi?</AlertDialogTitle>
        <AlertDialogDescription>
          Sınav kaydı, ders ve soru sonuçları kalıcı olarak silinir; grafikler ve öneriler yeniden hesaplanır. Bu işlem geri alınamaz.
        </AlertDialogDescription>
        <form action={action} className="space-y-4">
          <input type="hidden" name="examId" value={examId} />
          {hasPdf ? (
            <label className="flex min-h-10 items-center gap-2.5 text-sm">
              <input type="checkbox" name="deletePdf" className="size-5 accent-destructive" /> İlişkili PDF dosyasını da sil
            </label>
          ) : null}
          <div aria-live="polite">{state?.error ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}</div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogClose render={<Button type="button" variant="outline" />}>Vazgeç</AlertDialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
              Kalıcı olarak sil
            </Button>
          </div>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
