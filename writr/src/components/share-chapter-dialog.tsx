import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  Loader2Icon,
  RefreshCwIcon,
} from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { BracketShortcut } from "@/components/shell/sidebar-menus";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SharedChapterLink } from "@/lib/beta-reader";
import { isTauri } from "@/lib/store";

export interface ShareChapterDialogProps {
  readonly open: boolean;
  readonly chapterTitle: string;
  readonly state: {
    readonly isPending: boolean;
    readonly error: string | null;
    readonly result: SharedChapterLink | null;
  };
  readonly onOpenChange: (open: boolean) => void;
  readonly onRetry: () => void;
}

function formatExpiryDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "Expires in 7 days";
  const formatted = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(parsed));
  return `Expires ${formatted}`;
}

export function ShareChapterDialog({
  open,
  chapterTitle,
  state,
  onOpenChange,
  onRetry,
}: ShareChapterDialogProps) {
  const [copied, setCopied] = useState(false);

  const handleClose = useCallback(() => {
    setCopied(false);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) setCopied(false);
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  const handleCopy = useCallback(() => {
    const url = state.result?.shareUrl;
    if (!url) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopied(true);
          toast.success("Share link copied to clipboard.");
        })
        .catch(() => {
          toast.error("Could not copy automatically. Select the link box to copy.");
        });
    }
  }, [state.result?.shareUrl]);

  const handleOpenLink = useCallback(() => {
    const url = state.result?.shareUrl;
    if (!url) return;
    if (isTauri) {
      void import("@tauri-apps/plugin-opener")
        .then(({ openUrl }) => openUrl(url))
        .catch(() => {
          window.open(url, "_blank", "noopener,noreferrer");
        });
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }, [state.result?.shareUrl]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-lg gap-5 rounded-2xl border border-foreground/12 bg-card p-6 shadow-lg ring-0 sm:max-w-lg"
      >
        <div className="flex min-w-0 items-start justify-between gap-4">
          <DialogHeader className="min-w-0 gap-1">
            <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
              Beta reader share
            </span>
            <DialogTitle className="truncate text-[20px] leading-snug font-normal tracking-tight text-foreground">
              {chapterTitle}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Anyone with this private link can read a formatted snapshot of this chapter.
            </DialogDescription>
          </DialogHeader>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close share dialog"
            className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-sm px-1.5 py-1 transition-opacity duration-120 hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
          >
            <BracketShortcut keys={["Esc"]} />
          </button>
        </div>

        {state.isPending && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-canvas-soft px-6 py-10 text-center"
          >
            <Loader2Icon
              data-spinner=""
              className="size-6 animate-spin text-primary"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">Generating share link...</p>
              <p className="text-xs text-muted-foreground">
                Uploading chapter snapshot to beta reader.
              </p>
            </div>
          </div>
        )}

        {!state.isPending && state.error && (
          <div className="flex flex-col gap-4">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive"
            >
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{state.error}</span>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                className="min-h-10 rounded-md px-4 text-sm"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={onRetry}
                className="min-h-10 gap-1.5 rounded-md px-4 text-sm font-medium"
              >
                <RefreshCwIcon className="size-3.5" aria-hidden="true" />
                <span>Try again</span>
              </Button>
            </div>
          </div>
        )}

        {!state.isPending && !state.error && state.result && (
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>Share link ready</span>
              </div>
              <span className="text-xs opacity-90">
                {formatExpiryDate(state.result.expiresAt)}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="beta-share-url"
                className="text-xs font-medium text-muted-foreground"
              >
                Private reader URL
              </label>
              <input
                id="beta-share-url"
                type="text"
                readOnly
                value={state.result.shareUrl}
                className="h-11 w-full min-w-0 rounded-md border border-border bg-canvas-soft px-3 font-mono text-xs text-foreground select-all focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-foreground/10 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleOpenLink}
                className="min-h-10 gap-1.5 rounded-md border-foreground/15 px-4 text-sm"
              >
                <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                <span>Open</span>
              </Button>
              <Button
                type="button"
                onClick={handleCopy}
                className="min-h-10 gap-1.5 rounded-md px-4 text-sm font-medium"
              >
                {copied ? (
                  <>
                    <CheckIcon className="size-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="size-3.5" aria-hidden="true" />
                    <span>Copy link</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
