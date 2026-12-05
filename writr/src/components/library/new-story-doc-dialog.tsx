import { BookSearchIcon, FileTextIcon, SparklesIcon } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import type * as React from "react";
import { useCallback, useState } from "react";
import * as v from "valibot";

import {
  buildExcerptFromContent,
  categoryToGroup,
  type ExtractedCandidate,
  extractCandidatesFromDraft,
  LibraryCategorySchema,
  NewStoryDocSchema,
  parseTagsInput,
  synthesizeCardFromNotes,
} from "@/components/library/story-doc-draft";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { DESKTOP_PILL_SPRING, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { LIBRARY_CATEGORY_LABELS, type LibraryCategory, type LibraryEntry } from "@/types/library";

type CreationMode = "blank" | "ai" | "extract";

const CREATION_MODES: readonly { value: CreationMode; label: string }[] = [
  { value: "blank", label: "Blank card" },
  { value: "ai", label: "Build with AI" },
  { value: "extract", label: "Extract from draft" },
];

const CATEGORY_OPTIONS = Object.entries(LIBRARY_CATEGORY_LABELS) as [LibraryCategory, string][];

interface ModeTabButtonProps {
  value: CreationMode;
  label: string;
  active: boolean;
  onSelect: (mode: CreationMode) => void;
}

function ModeTabButton({ value, label, active, onSelect }: ModeTabButtonProps) {
  const reduceMotion = useReducedMotion();
  const pillTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING;

  const handleClick = useCallback(() => {
    onSelect(value);
  }, [onSelect, value]);

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={handleClick}
      className={cn(
        "relative flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-[13px] font-medium transition-colors duration-120 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring select-none",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active && (
        <motion.span
          layoutId="new-story-doc-mode"
          transition={pillTransition}
          aria-hidden="true"
          className="absolute inset-0 rounded-[6px] bg-card shadow-xs ring-1 ring-border"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {value === "blank" && <FileTextIcon className="size-3.5" aria-hidden="true" />}
        {value === "ai" && <SparklesIcon className="size-3.5" aria-hidden="true" />}
        {value === "extract" && <BookSearchIcon className="size-3.5" aria-hidden="true" />}
        <span>{label}</span>
      </span>
    </button>
  );
}

interface CandidateRowProps {
  candidate: ExtractedCandidate;
  onToggle: (id: string, checked: boolean) => void;
}

function CandidateRow({ candidate, onToggle }: CandidateRowProps) {
  const handleCheckedChange = useCallback(
    (checked: boolean) => {
      onToggle(candidate.id, checked);
    },
    [candidate.id, onToggle],
  );

  return (
    <label
      htmlFor={candidate.id}
      className="flex cursor-pointer items-start gap-2.5 rounded-[6px] border border-border bg-card p-3 transition-colors duration-120 ease-out hover:border-foreground/20"
    >
      <Checkbox
        id={candidate.id}
        checked={candidate.selected}
        onCheckedChange={handleCheckedChange}
        className="mt-0.5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-semibold text-foreground">
            {candidate.title}
          </span>
          <span className="shrink-0 rounded-full border border-border bg-canvas-soft px-2 py-0.5 text-[11px] text-muted-foreground">
            {LIBRARY_CATEGORY_LABELS[candidate.category]}
          </span>
        </div>
        <p className="line-clamp-2 text-xs text-muted-foreground">{candidate.excerpt}</p>
      </div>
    </label>
  );
}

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

  const handleModeChange = useCallback((next: CreationMode) => {
    setMode(next);
    setErrorMessage(null);
  }, []);

  const handleCategoryChange = useCallback((value: unknown) => {
    const parsed = v.safeParse(LibraryCategorySchema, value);
    if (parsed.success) {
      setCategory(parsed.output);
    }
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
      const created: LibraryEntry[] = approved.map((item, idx) => ({
        id: `lib-${Date.now()}-${idx}`,
        ownerId: "local",
        title: item.title,
        category: item.category,
        excerpt: item.excerpt,
        content: item.content,
        tags: item.tags,
        group: categoryToGroup(item.category),
        assistantStatus: "ready",
        chunkCount: 1,
        updatedAt: "Just now",
      }));
      onSaveEntries(created);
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
    const entry: LibraryEntry = {
      id: `lib-${Date.now()}`,
      ownerId: "local",
      title: parsed.output.title,
      category: parsed.output.category,
      excerpt: buildExcerptFromContent(parsed.output.content),
      content: parsed.output.content,
      tags: parsed.output.tags,
      group: categoryToGroup(parsed.output.category),
      assistantStatus: "ready",
      chunkCount: parsed.output.content ? 1 : 0,
      updatedAt: "Just now",
    };
    onSaveEntries([entry]);
    onClose();
  }, [candidates, category, content, mode, onClose, onSaveEntries, tagsText, title]);

  const selectedExtractCount = candidates.filter((item) => item.selected).length;
  const saveButtonLabel =
    mode === "extract" && selectedExtractCount > 0
      ? `Save ${selectedExtractCount} ${selectedExtractCount === 1 ? "card" : "cards"}`
      : "Save to Library";

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader className="gap-1">
        <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
          New Story Document
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">
          Capture story details, structure rough notes, or pull cards from an existing draft.
        </DialogDescription>
      </DialogHeader>

      <LayoutGroup id="new-story-doc-modes">
        <fieldset
          aria-label="Creation mode"
          className="flex items-center gap-1 rounded-[8px] border-0 bg-muted/75 p-1"
        >
          {CREATION_MODES.map((item) => (
            <ModeTabButton
              key={item.value}
              value={item.value}
              label={item.label}
              active={mode === item.value}
              onSelect={handleModeChange}
            />
          ))}
        </fieldset>
      </LayoutGroup>

      {mode !== "extract" && (
        <div className="flex items-center gap-2 rounded-[6px] border border-border bg-canvas-soft px-3 py-2">
          <label htmlFor="new-doc-category" className="text-xs font-medium text-muted-foreground">
            Category
          </label>
          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger
              id="new-doc-category"
              size="sm"
              className="h-7 rounded-[6px] bg-card text-xs"
            >
              <SelectValue>{LIBRARY_CATEGORY_LABELS[category]}</SelectValue>
            </SelectTrigger>
            <SelectContent align="start">
              {CATEGORY_OPTIONS.map(([val, label]) => (
                <SelectItem key={val} value={val}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {mode === "ai" && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-doc-rough-notes" className="text-xs font-medium text-foreground">
              Paste rough notes or describe what you want captured
            </label>
            <Textarea
              id="new-doc-rough-notes"
              value={roughNotes}
              onChange={handleRoughNotesChange}
              placeholder="The Ferryman only speaks on tide bells, carries a brass tally-slate, owes a debt to Ivo Vane..."
              className="min-h-24 resize-none rounded-[6px] bg-card text-[13px] leading-relaxed"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              Nothing is saved until you review and approve the card below.
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDraftCard}
              className="h-8 gap-1.5 rounded-[6px] bg-card px-3 text-xs font-medium"
            >
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              Draft card
            </Button>
          </div>
        </div>
      )}

      {mode === "extract" && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-doc-draft-source" className="text-xs font-medium text-foreground">
              Paste a chapter or scene excerpt
            </label>
            <Textarea
              id="new-doc-draft-source"
              value={draftText}
              onChange={handleDraftTextChange}
              placeholder="Paste paragraphs from your draft to pull out characters, places, or lore..."
              className="min-h-24 resize-none rounded-[6px] bg-card text-[13px] leading-relaxed"
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleScanDraft}
              className="h-8 gap-1.5 rounded-[6px] bg-card px-3 text-xs font-medium"
            >
              <BookSearchIcon className="size-3.5" aria-hidden="true" />
              Scan draft
            </Button>
          </div>
          {candidates.length > 0 && (
            <div className="flex max-h-44 flex-col gap-2 overflow-y-auto rounded-[6px] border border-border bg-canvas-soft p-2.5">
              {candidates.map((candidate) => (
                <CandidateRow
                  key={candidate.id}
                  candidate={candidate}
                  onToggle={handleToggleCandidate}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {(mode === "blank" || (mode === "ai" && hasPreview)) && (
        <>
          {mode === "ai" && <Separator />}
          <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-canvas-soft p-3.5">
            {mode === "ai" && (
              <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Preview (editable before saving)
              </span>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-doc-title" className="text-xs font-medium text-foreground">
                Title
              </label>
              <Input
                id="new-doc-title"
                value={title}
                onChange={handleTitleChange}
                placeholder="e.g. The Ferryman"
                className="h-8 rounded-[6px] bg-card text-[13px]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-doc-notes" className="text-xs font-medium text-foreground">
                Notes
              </label>
              <Textarea
                id="new-doc-notes"
                value={content}
                onChange={handleContentChange}
                placeholder="Write details, background lore, or editorial notes..."
                className="min-h-24 resize-none rounded-[6px] bg-card text-[13px] leading-relaxed"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-doc-tags" className="text-xs font-medium text-foreground">
                Tags
              </label>
              <Input
                id="new-doc-tags"
                value={tagsText}
                onChange={handleTagsChange}
                placeholder="harbor, act-1 (comma separated)"
                className="h-8 rounded-[6px] bg-card text-xs"
              />
            </div>
          </div>
        </>
      )}

      {errorMessage && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {errorMessage}
        </p>
      )}

      <DialogFooter className="border-t border-border pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="h-8 rounded-[6px] px-3 text-[13px] shadow-none"
        >
          Discard
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleSave}
          className="h-8 rounded-[6px] bg-primary px-3.5 text-[13px] font-medium text-primary-foreground shadow-none hover:bg-primary-active"
        >
          {saveButtonLabel}
        </Button>
      </DialogFooter>
    </div>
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-canvas p-5 sm:max-w-xl">
        <NewStoryDocDialogBody
          key={open ? "open" : "closed"}
          onClose={handleClose}
          onSaveEntries={onSaveEntries}
        />
      </DialogContent>
    </Dialog>
  );
}
