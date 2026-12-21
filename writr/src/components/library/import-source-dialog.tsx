import { ArrowRightIcon, Loader2Icon } from "lucide-react";
import type * as React from "react";
import { useCallback, useMemo, useRef, useState } from "react";
import * as v from "valibot";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  formatSourceImportError,
  type ImportSourceMode,
  ImportSourceModeSchema,
  ingestLocalFileSource,
  ingestPastedTextSource,
  ingestWebUrlSource,
} from "@/lib/source-import";
import type { LibraryEntry } from "@/types/library";

const ACCEPTED_FILES =
  ".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const MODE_TABS: readonly { value: ImportSourceMode; label: string }[] = [
  { value: "web", label: "Web Link" },
  { value: "text", label: "Paste Text" },
  { value: "file", label: "Local File" },
];

const SEGMENTED_TAB_CLASS =
  "h-full flex-1 gap-1.5 rounded-none px-2 text-[11px] font-medium tracking-[0.06em] uppercase text-muted-foreground shadow-none ring-0 transition-colors duration-120 hover:text-foreground aria-pressed:border aria-pressed:border-foreground/15 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-none aria-pressed:ring-0 data-pressed:border data-pressed:border-foreground/15 data-pressed:bg-card data-pressed:text-foreground data-pressed:shadow-none data-pressed:ring-0";

const SUBMIT_LABELS: Readonly<Record<ImportSourceMode, string>> = {
  web: "Import Web Page",
  text: "Save Text Source",
  file: "Import File",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ImportDialogBodyProps {
  initialMode: ImportSourceMode;
  onClose: () => void;
  onImported: (entry: LibraryEntry) => void;
}

function ImportSourceDialogBody({ initialMode, onClose, onImported }: ImportDialogBodyProps) {
  const [mode, setMode] = useState<ImportSourceMode>(initialMode);
  const [url, setUrl] = useState("");
  const [webTitle, setWebTitle] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [textBody, setTextBody] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleChooseFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleModeChange = useCallback((groupValue: string[]) => {
    const parsed = v.safeParse(ImportSourceModeSchema, groupValue[0]);
    if (parsed.success) {
      setMode(parsed.output);
      setErrorMessage(null);
    }
  }, []);

  const handleUrlChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setUrl(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleWebTitleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setWebTitle(event.target.value);
  }, []);

  const handleTextTitleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setTextTitle(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleTextBodyChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTextBody(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setErrorMessage(null);
  }, []);

  const handleFileTitleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setFileTitle(event.target.value);
  }, []);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    onClose();
  }, [onClose]);

  const runImport = useCallback(async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      if (mode === "text") {
        const entry = ingestPastedTextSource(textTitle, textBody);
        onImported(entry);
        onClose();
        return;
      }
      if (mode === "file") {
        if (!selectedFile) {
          throw new Error("Choose a .txt, .md, or .docx file to import.");
        }
        const entry = await ingestLocalFileSource(selectedFile, fileTitle);
        onImported(entry);
        onClose();
        return;
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const entry = await ingestWebUrlSource(url, webTitle, controller.signal);
      onImported(entry);
      onClose();
    } catch (error) {
      setErrorMessage(formatSourceImportError(error));
    } finally {
      abortRef.current = null;
      setIsSubmitting(false);
    }
  }, [fileTitle, mode, onClose, onImported, selectedFile, textBody, textTitle, url, webTitle]);

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void runImport();
    },
    [runImport],
  );

  const modeValues = useMemo(() => [mode], [mode]);
  const submitLabel = SUBMIT_LABELS[mode];

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card">
      <DialogHeader className="gap-1.5 bg-card px-6 pt-6 pb-4">
        <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
          03 / Sources
        </span>
        <DialogTitle className="text-[22px] leading-tight font-normal tracking-tight text-foreground">
          Import Source
        </DialogTitle>
        <DialogDescription className="text-[13px] leading-relaxed tracking-[0.019em] text-muted-foreground">
          Add a web page, pasted text, or local document to your saved sources.
        </DialogDescription>
      </DialogHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-card px-6 pb-5">
        <ToggleGroup
          aria-label="Source import type"
          variant="segmented"
          value={modeValues}
          onValueChange={handleModeChange}
          spacing={1}
          className="h-10 w-full items-stretch rounded-none border border-foreground/12 bg-muted p-1"
        >
          {MODE_TABS.map((tab) => (
            <ToggleGroupItem
              key={tab.value}
              value={tab.value}
              disabled={isSubmitting}
              className={SEGMENTED_TAB_CLASS}
            >
              {mode === tab.value && (
                <span aria-hidden="true" className="text-[9px] leading-none">
                  ▸
                </span>
              )}
              <span>{tab.label}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {mode === "web" && (
          <FieldGroup className="rounded-none border border-foreground/12 bg-muted/50 p-4">
            <Field>
              <FieldLabel htmlFor="import-source-url">Web page link</FieldLabel>
              <Input
                id="import-source-url"
                type="url"
                value={url}
                onChange={handleUrlChange}
                disabled={isSubmitting}
                placeholder="https://example.com/historical-article"
                aria-invalid={Boolean(errorMessage)}
                className="h-10 rounded-none border-foreground/12 bg-card text-[13px] shadow-none"
              />
              <FieldDescription>
                Extracts readable article text from any public web page.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="import-source-web-title">Custom title (optional)</FieldLabel>
              <Input
                id="import-source-web-title"
                type="text"
                value={webTitle}
                onChange={handleWebTitleChange}
                disabled={isSubmitting}
                placeholder="Leave blank to use the article title"
                className="h-10 rounded-none border-foreground/12 bg-card text-[13px] shadow-none"
              />
            </Field>
          </FieldGroup>
        )}

        {mode === "text" && (
          <FieldGroup className="rounded-none border border-foreground/12 bg-muted/50 p-4">
            <Field>
              <FieldLabel htmlFor="import-source-text-title">Source title</FieldLabel>
              <Input
                id="import-source-text-title"
                type="text"
                value={textTitle}
                onChange={handleTextTitleChange}
                disabled={isSubmitting}
                placeholder="e.g. Harbor Watch Bell Schedule"
                aria-invalid={Boolean(errorMessage && !textTitle.trim())}
                className="h-10 rounded-none border-foreground/12 bg-card text-[13px] shadow-none"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="import-source-text-body">Reference text</FieldLabel>
              <Textarea
                id="import-source-text-body"
                value={textBody}
                onChange={handleTextBodyChange}
                disabled={isSubmitting}
                placeholder="Paste research excerpts, interview transcripts, or field notes..."
                aria-invalid={Boolean(errorMessage && !textBody.trim())}
                className="min-h-28 resize-none rounded-none border-foreground/12 bg-card text-[13px] leading-relaxed shadow-none"
              />
            </Field>
          </FieldGroup>
        )}

        {mode === "file" && (
          <FieldGroup className="rounded-none border border-foreground/12 bg-muted/50 p-4">
            <Field>
              <FieldLabel htmlFor="import-source-file">Document file</FieldLabel>
              <input
                ref={fileInputRef}
                id="import-source-file"
                type="file"
                accept={ACCEPTED_FILES}
                onChange={handleFileChange}
                disabled={isSubmitting}
                className="sr-only"
              />
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleChooseFile}
                aria-invalid={Boolean(errorMessage)}
                className="flex h-11 w-full items-center justify-between gap-3 rounded-none border border-foreground/12 bg-card px-3.5 text-left transition-colors hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
              >
                <span className="text-[13px] font-medium text-foreground">Choose File</span>
                <span className="truncate text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase">
                  {selectedFile
                    ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                    : "No file chosen"}
                </span>
              </button>
              <FieldDescription className="text-xs text-muted-foreground">
                Supports .txt, .md, and .docx up to 10 MB.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="import-source-file-title">Custom title (optional)</FieldLabel>
              <Input
                id="import-source-file-title"
                type="text"
                value={fileTitle}
                onChange={handleFileTitleChange}
                disabled={isSubmitting}
                placeholder="Leave blank to use the file name"
                className="h-10 rounded-none border-foreground/12 bg-card text-[13px] shadow-none"
              />
            </Field>
          </FieldGroup>
        )}

        {errorMessage && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {errorMessage}
          </p>
        )}
      </div>

      <DialogFooter className="flex-row items-center justify-between border-t border-foreground/12 bg-card px-6 py-4 sm:justify-between">
        <span className="text-[10px] leading-none font-normal tracking-[0.08em] text-muted-foreground uppercase">
          Indexed locally
        </span>
        <div className="flex items-center gap-4">
          <DialogClose
            render={
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-none px-1 py-1 text-[11px] leading-none font-normal tracking-[0.06em] text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              />
            }
          >
            <span className="text-foreground/35">[</span>
            <span>Cancel</span>
            <span className="text-foreground/35">]</span>
          </DialogClose>
          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting}
            className="h-9 gap-1.5 rounded-none px-4 text-[11px] font-medium tracking-[0.06em] uppercase shadow-none"
          >
            {isSubmitting ? (
              <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            <span>{isSubmitting ? "Importing..." : submitLabel}</span>
            {!isSubmitting && (
              <ArrowRightIcon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export interface ImportSourceDialogProps {
  open: boolean;
  initialMode?: ImportSourceMode;
  onOpenChange: (open: boolean) => void;
  onImported: (entry: LibraryEntry) => void;
}

export function ImportSourceDialog({
  open,
  initialMode = "web",
  onOpenChange,
  onImported,
}: ImportSourceDialogProps) {
  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-none border border-foreground/12 bg-canvas p-0 shadow-none ring-0 sm:max-w-lg"
      >
        <ImportSourceDialogBody
          key={open ? `open-${initialMode}` : "closed"}
          initialMode={initialMode}
          onClose={handleClose}
          onImported={onImported}
        />
      </DialogContent>
    </Dialog>
  );
}
