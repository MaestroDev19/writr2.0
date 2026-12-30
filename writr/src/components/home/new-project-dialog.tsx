import { ArrowRightIcon, UploadIcon } from "lucide-react";
import type * as React from "react";
import { useCallback, useState } from "react";
import * as v from "valibot";

import { BracketShortcut } from "@/components/shell/sidebar-menus";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createProjectWithOpeningChapter, NewProjectInputSchema } from "@/lib/home-overview";
import type { Book, Page } from "@/types";

export interface NewProjectDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCreated: (created: { book: Book; chapter: Page }) => void;
  readonly onImportInstead: () => void;
}

interface NewProjectFormBodyProps {
  readonly onCancel: () => void;
  readonly onCreated: (created: { book: Book; chapter: Page }) => void;
  readonly onImportInstead: () => void;
}

function NewProjectFormBody({ onCancel, onCreated, onImportInstead }: NewProjectFormBodyProps) {
  const [title, setTitle] = useState("");
  const [openingChapterTitle, setOpeningChapterTitle] = useState("Chapter 1");
  const [titleError, setTitleError] = useState<string | null>(null);

  const handleTitleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    setTitleError(null);
  }, []);

  const handleChapterChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setOpeningChapterTitle(event.target.value);
  }, []);

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const parsed = v.safeParse(NewProjectInputSchema, {
        title,
        openingChapterTitle,
      });
      if (!parsed.success) {
        setTitleError(parsed.issues[0]?.message ?? "Enter a valid project title.");
        return;
      }
      const created = createProjectWithOpeningChapter(parsed.output);
      onCreated(created);
    },
    [onCreated, openingChapterTitle, title],
  );

  return (
    <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-5">
      <FieldGroup className="gap-4">
        <Field data-invalid={Boolean(titleError)} className="min-w-0 gap-1.5">
          <FieldLabel htmlFor="new-project-title" className="text-sm font-medium text-foreground">
            Project title
          </FieldLabel>
          <Input
            id="new-project-title"
            type="text"
            autoFocus
            value={title}
            onChange={handleTitleChange}
            placeholder="Mara Chronicles Ravel"
            aria-invalid={Boolean(titleError)}
            className="h-11 rounded-md border-foreground/15 bg-background px-3 text-sm shadow-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
          />
          <FieldDescription className="text-xs text-muted-foreground">
            You can rename this book anytime from the workspace sidebar.
          </FieldDescription>
          {titleError && <FieldError className="text-xs">{titleError}</FieldError>}
        </Field>

        <Field className="min-w-0 gap-1.5">
          <FieldLabel htmlFor="new-project-chapter" className="text-sm font-medium text-foreground">
            Opening chapter
          </FieldLabel>
          <Input
            id="new-project-chapter"
            type="text"
            value={openingChapterTitle}
            onChange={handleChapterChange}
            placeholder="Chapter 1"
            className="h-11 rounded-md border-foreground/15 bg-background px-3 text-sm shadow-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
          />
          <FieldDescription className="text-xs text-muted-foreground">
            Opens immediately in the writing canvas once created.
          </FieldDescription>
        </Field>
      </FieldGroup>

      <DialogFooter className="flex-col gap-3 border-t border-foreground/10 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          onClick={onImportInstead}
          className="h-10 justify-start rounded-md px-2 text-xs font-normal text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          <span>Import draft instead</span>
        </Button>

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 rounded-md border-foreground/15 px-4 text-sm shadow-none"
          >
            Cancel
          </Button>
          <Button type="submit" className="h-10 rounded-md px-4 text-sm font-medium shadow-xs">
            <span>Create &amp; write</span>
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export function NewProjectDialog({
  open,
  onOpenChange,
  onCreated,
  onImportInstead,
}: NewProjectDialogProps) {
  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const handleImportClick = useCallback(() => {
    onOpenChange(false);
    onImportInstead();
  }, [onImportInstead, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-lg gap-5 rounded-2xl border border-foreground/12 bg-card p-6 shadow-lg ring-0 sm:max-w-lg"
      >
        <div className="flex min-w-0 items-start justify-between gap-4">
          <DialogHeader className="min-w-0 gap-1">
            <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
              New project
            </span>
            <DialogTitle className="text-[20px] leading-snug font-normal tracking-tight text-foreground">
              Start a new manuscript
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Create a local book and jump straight into its opening chapter.
            </DialogDescription>
          </DialogHeader>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close new project dialog"
            className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-sm px-1.5 py-1 transition-opacity duration-120 hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
          >
            <BracketShortcut keys={["Esc"]} />
          </button>
        </div>

        {open && (
          <NewProjectFormBody
            key="open"
            onCancel={handleClose}
            onCreated={onCreated}
            onImportInstead={handleImportClick}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
