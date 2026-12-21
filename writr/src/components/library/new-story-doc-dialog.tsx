import { ArrowRightIcon } from "lucide-react";
import type * as React from "react";
import { useCallback, useMemo, useState } from "react";
import * as v from "valibot";

import { StoryDocAiForm } from "@/components/library/story-doc-ai-form";
import {
  buildEntriesFromCandidates,
  buildSingleEntry,
  CardFieldsSection,
} from "@/components/library/story-doc-card-fields";
import {
  type ExtractedCandidate,
  extractCandidatesFromDraft,
  LibraryCategorySchema,
  NewStoryDocSchema,
  parseTagsInput,
  synthesizeCardFromNotes,
} from "@/components/library/story-doc-draft";
import { StoryDocExtractForm } from "@/components/library/story-doc-extract-form";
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LIBRARY_CATEGORY_LABELS, type LibraryCategory, type LibraryEntry } from "@/types/library";

const CreationModeSchema = v.picklist(["blank", "ai", "extract"]);
type CreationMode = v.InferOutput<typeof CreationModeSchema>;

const CATEGORY_OPTIONS = Object.entries(LIBRARY_CATEGORY_LABELS) as [LibraryCategory, string][];

const MODE_TABS: readonly { value: CreationMode; label: string }[] = [
  { value: "blank", label: "Blank Card" },
  { value: "ai", label: "Build with AI" },
  { value: "extract", label: "Extract" },
];

const SEGMENTED_TAB_CLASS =
  "h-full flex-1 gap-1.5 rounded-none px-2 text-[11px] font-medium tracking-[0.06em] uppercase text-muted-foreground shadow-none ring-0 transition-colors duration-120 hover:text-foreground aria-pressed:border aria-pressed:border-foreground/15 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-none aria-pressed:ring-0 data-pressed:border data-pressed:border-foreground/15 data-pressed:bg-card data-pressed:text-foreground data-pressed:shadow-none data-pressed:ring-0";

interface DialogBodyProps {
  onClose: () => void;
  onSaveEntries: (entries: LibraryEntry[]) => void;
}

function NewStoryDocDialogBody({ onClose, onSaveEntries }: DialogBodyProps) {
  const [mode, setMode] = useState<CreationMode>("ai");
  const [category, setCategory] = useState<LibraryCategory>("character");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [roughNotes, setRoughNotes] = useState("");
  const [hasPreview, setHasPreview] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [candidates, setCandidates] = useState<ExtractedCandidate[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleModeGroupChange = useCallback((groupValue: string[]) => {
    const parsed = v.safeParse(CreationModeSchema, groupValue[0]);
    if (parsed.success) {
      setMode(parsed.output);
      setErrorMessage(null);
    }
  }, []);

  const handleCategoryChange = useCallback((value: unknown) => {
    const parsed = v.safeParse(LibraryCategorySchema, value);
    if (parsed.success) setCategory(parsed.output);
  }, []);

  const handleTitleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleContentChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(event.target.value);
  }, []);

  const handleTagsChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setTagsText(event.target.value);
  }, []);

  const handleRoughNotesChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setRoughNotes(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleDraftTextChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraftText(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleDraftCard = useCallback(() => {
    if (!roughNotes.trim()) {
      setErrorMessage("Paste rough notes or describe what you want captured first.");
      return;
    }
    const synthesized = synthesizeCardFromNotes(roughNotes, category);
    setTitle(synthesized.title);
    setContent(synthesized.content);
    setTagsText(synthesized.tags.join(", "));
    setHasPreview(true);
    setErrorMessage(null);
  }, [category, roughNotes]);

  const handleScanDraft = useCallback(() => {
    const found = extractCandidatesFromDraft(draftText);
    if (found.length === 0) {
      setErrorMessage("Paste a chapter excerpt to extract characters, lore, or notes.");
      return;
    }
    setCandidates(found);
    setErrorMessage(null);
  }, [draftText]);

  const handleToggleCandidate = useCallback((id: string, checked: boolean) => {
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: checked } : item)),
    );
  }, []);

  const handleSave = useCallback(() => {
    if (mode === "extract") {
      const approved = candidates.filter((item) => item.selected);
      if (approved.length === 0) {
        setErrorMessage("Scan a draft and select at least one card to save.");
        return;
      }
      onSaveEntries(buildEntriesFromCandidates(approved));
      onClose();
      return;
    }

    const parsed = v.safeParse(NewStoryDocSchema, {
      title,
      category,
      content,
      tags: parseTagsInput(tagsText),
    });
    if (!parsed.success) {
      setErrorMessage(parsed.issues[0]?.message ?? "Check your card fields and try again.");
      return;
    }
    onSaveEntries([buildSingleEntry(parsed.output)]);
    onClose();
  }, [candidates, category, content, mode, onClose, onSaveEntries, tagsText, title]);

  const cardValues = useMemo(() => ({ title, content, tagsText }), [content, tagsText, title]);
  const cardHandlers = useMemo(
    () => ({
      onTitleChange: handleTitleChange,
      onContentChange: handleContentChange,
      onTagsChange: handleTagsChange,
    }),
    [handleContentChange, handleTagsChange, handleTitleChange],
  );
  const modeValues = useMemo(() => [mode], [mode]);

  const selectedCount = candidates.filter((item) => item.selected).length;
  const saveButtonLabel =
    mode === "extract" && selectedCount > 0
      ? `Save ${selectedCount} ${selectedCount === 1 ? "Card" : "Cards"}`
      : "Save to Library";

  return (
    <>
      <DialogHeader className="gap-1.5 bg-card px-6 pt-6 pb-4">
        <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
          02 / Story Bible
        </span>
        <DialogTitle className="text-[22px] leading-tight font-normal tracking-tight text-foreground">
          New Story Document
        </DialogTitle>
        <DialogDescription className="text-[13px] leading-relaxed tracking-[0.019em] text-muted-foreground">
          Capture story details, structure rough notes, or pull cards from a draft.
        </DialogDescription>
      </DialogHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-card px-6 pb-5">
        <ToggleGroup
          aria-label="Creation mode"
          variant="segmented"
          value={modeValues}
          onValueChange={handleModeGroupChange}
          spacing={1}
          className="h-10 w-full items-stretch rounded-none border border-foreground/12 bg-muted p-1"
        >
          {MODE_TABS.map((tab) => (
            <ToggleGroupItem key={tab.value} value={tab.value} className={SEGMENTED_TAB_CLASS}>
              {mode === tab.value && (
                <span aria-hidden="true" className="text-[9px] leading-none">
                  ▸
                </span>
              )}
              <span>{tab.label}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="flex flex-col gap-4 rounded-none border border-foreground/12 bg-muted/50 p-4">
          {mode !== "extract" && (
            <Field orientation="horizontal" className="items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor="new-doc-category" className="text-[13px] font-medium">
                  Category
                </FieldLabel>
                <FieldDescription className="text-xs text-muted-foreground">
                  Groups this card inside your Story Bible.
                </FieldDescription>
              </div>
              <Select value={category} onValueChange={handleCategoryChange}>
                <SelectTrigger
                  id="new-doc-category"
                  className="h-9 w-36 rounded-none border-foreground/12 bg-card text-[13px] shadow-none"
                >
                  <SelectValue>{LIBRARY_CATEGORY_LABELS[category]}</SelectValue>
                </SelectTrigger>
                <SelectContent align="end" className="rounded-none">
                  <SelectGroup>
                    {CATEGORY_OPTIONS.map(([val, label]) => (
                      <SelectItem key={val} value={val} className="rounded-none">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}

          {mode === "ai" && (
            <StoryDocAiForm
              roughNotes={roughNotes}
              onRoughNotesChange={handleRoughNotesChange}
              onDraftCard={handleDraftCard}
            />
          )}

          {mode === "extract" && (
            <StoryDocExtractForm
              draftText={draftText}
              candidates={candidates}
              onDraftTextChange={handleDraftTextChange}
              onScanDraft={handleScanDraft}
              onToggleCandidate={handleToggleCandidate}
            />
          )}

          {(mode === "blank" || (mode === "ai" && hasPreview)) && (
            <CardFieldsSection
              showPreviewBadge={mode === "ai"}
              values={cardValues}
              handlers={cardHandlers}
            />
          )}
        </div>

        {errorMessage && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {errorMessage}
          </p>
        )}
      </div>

      <DialogFooter className="flex-row items-center justify-between border-t border-foreground/12 bg-card px-6 py-4 sm:justify-between">
        <span className="text-[10px] leading-none font-normal tracking-[0.08em] text-muted-foreground uppercase">
          Saved after review
        </span>
        <div className="flex items-center gap-4">
          <DialogClose
            render={
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-none px-1 py-1 text-[11px] leading-none font-normal tracking-[0.06em] text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              />
            }
          >
            <span className="text-foreground/35">[</span>
            <span>Cancel</span>
            <span className="text-foreground/35">]</span>
          </DialogClose>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            className="h-9 gap-1.5 rounded-none px-4 text-[11px] font-medium tracking-[0.06em] uppercase shadow-none"
          >
            <span>{saveButtonLabel}</span>
            <ArrowRightIcon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

export interface NewStoryDocDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveEntries: (entries: LibraryEntry[]) => void;
}

export function NewStoryDocDialog({ open, onOpenChange, onSaveEntries }: NewStoryDocDialogProps) {
  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-none border border-foreground/12 bg-canvas p-0 shadow-none ring-0 sm:max-w-xl"
      >
        <NewStoryDocDialogBody
          key={open ? "open" : "closed"}
          onClose={handleClose}
          onSaveEntries={onSaveEntries}
        />
      </DialogContent>
    </Dialog>
  );
}

export { NewStoryDocDialog as NewStoryDocDrawer };
