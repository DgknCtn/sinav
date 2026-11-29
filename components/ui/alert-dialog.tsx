"use client";

import { AlertDialog as Primitive } from "@base-ui/react/alert-dialog";
import { cn } from "@/lib/utils";

/** Geri alınamaz işlemler için onay penceresi (odak tuzağı ve Esc ile kapanma dahil). */
function AlertDialog(props: Primitive.Root.Props) {
  return <Primitive.Root {...props} />;
}

function AlertDialogTrigger(props: Primitive.Trigger.Props) {
  return <Primitive.Trigger {...props} />;
}

function AlertDialogContent({ className, children, ...props }: Primitive.Popup.Props) {
  return (
    <Primitive.Portal>
      <Primitive.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs" />
      <Primitive.Popup
        className={cn(
          "fixed z-50 grid gap-4 bg-popover p-5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 transition-all duration-150 outline-none",
          // Telefonda alttan açılan panel, geniş ekranda ortalanmış pencere
          "inset-x-0 bottom-0 rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1.25rem)] data-ending-style:translate-y-4 data-ending-style:opacity-0 data-starting-style:translate-y-4 data-starting-style:opacity-0",
          "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-5 sm:data-ending-style:translate-y-[-48%] sm:data-starting-style:translate-y-[-48%]",
          className,
        )}
        {...props}
      >
        {children}
      </Primitive.Popup>
    </Primitive.Portal>
  );
}

function AlertDialogTitle({ className, ...props }: Primitive.Title.Props) {
  return <Primitive.Title className={cn("type-section-title text-lg", className)} {...props} />;
}

function AlertDialogDescription({ className, ...props }: Primitive.Description.Props) {
  return <Primitive.Description className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function AlertDialogClose(props: Primitive.Close.Props) {
  return <Primitive.Close {...props} />;
}

export { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger };
