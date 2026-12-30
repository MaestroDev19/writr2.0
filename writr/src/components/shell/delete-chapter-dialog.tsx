import { useCallback } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Page } from "@/types";

export interface DeleteChapterDialogProps {
  page: Page | null;
  onConfirm: (page: Page) => void;
  onClose: () => void;
}

export function DeleteChapterDialog({ page, onConfirm, onClose }: DeleteChapterDialogProps) {
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) onClose();
    },
    [onClose],
  );

  const handleConfirm = useCallback(() => {
    if (page) onConfirm(page);
  }, [onConfirm, page]);

  return (
    <AlertDialog open={page !== null} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="rounded-2xl border border-foreground/12 shadow-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete chapter?</AlertDialogTitle>
          <AlertDialogDescription>
            &ldquo;{page?.title ?? ""}&rdquo; will be removed from this book.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-md shadow-xs">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            className="rounded-md bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
