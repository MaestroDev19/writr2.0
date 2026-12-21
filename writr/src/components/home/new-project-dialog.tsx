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
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <FieldGroup className="gap-4">
        <Field data-invalid={Boolean(titleError)} className="gap-1.5">
          <FieldLabel htmlFor="new-project-title" className="text-xs font-medium text-foreground">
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
            className="h-10 rounded-none border-foreground/15 bg-background px-3 text-sm shadow-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <FieldDescription className="text-[11px] text-muted-foreground">
            You can rename this book anytime from the workspace sidebar.
          </FieldDescription>
          {titleError && <FieldError className="text-[11px]">{titleError}</FieldError>}
        </Field>

        <Field className="gap-1.5">
          <FieldLabel htmlFor="new-project-chapter" className="text-xs font-medium text-foreground">
            Opening chapter
          </FieldLabel>
          <Input
            id="new-project-chapter"
            type="text"
            value={openingChapterTitle}
            onChange={handleChapterChange}
            placeholder="Chapter 1"
            className="h-10 rounded-none border-foreground/15 bg-background px-3 text-sm shadow-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <FieldDescription className="text-[11px] text-muted-foreground">
            Opens immediately in the writing canvas once created.
          </FieldDescription>
        </Field>
      </FieldGroup>

      <DialogFooter className="flex-col gap-2 border-t border-foreground/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          onClick={onImportInstead}
          className="h-10 justify-start rounded-none px-2.5 text-xs font-normal text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          <span>Import .docx / .md / .txt instead</span>
        </Button>

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 rounded-none border-foreground/15 px-4 text-xs shadow-none"
          >
            Cancel
          </Button>
          <Button type="submit" className="h-10 rounded-none px-4 text-xs font-medium shadow-none">
            <span>Create & write</span>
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
        className="max-w-md gap-5 rounded-none border border-foreground/12 bg-card p-6 shadow-none ring-0 sm:max-w-md"
      >
        <div className="flex items-start justify-between gap-4">
          <DialogHeader className="gap-1">
            <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
              New project
            </span>
            <DialogTitle className="text-[20px] leading-snug font-normal tracking-tight text-foreground">
              Start a new manuscript
            </DialogTitle>
            <DialogDescription className="text-[12px] text-muted-foreground">
              Create a local book and jump straight into its opening chapter.
            </DialogDescription>
          </DialogHeader>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close new project dialog"
            className="mt-0.5 shrink-0 rounded-none py-0.5 transition-opacity duration-120 hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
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
