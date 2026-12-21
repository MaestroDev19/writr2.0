import { BookSearchIcon } from "lucide-react";
import type * as React from "react";
import { useCallback } from "react";

import type { ExtractedCandidate } from "@/components/library/story-doc-draft";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { LIBRARY_CATEGORY_LABELS } from "@/types/library";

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
      className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-md border border-border bg-card p-3 transition-colors duration-120 ease-out hover:border-foreground/20 motion-reduce:transition-none"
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
          <span className="shrink-0 rounded-none border border-border bg-canvas-soft px-2 py-0.5 text-[11px] text-muted-foreground">
            {LIBRARY_CATEGORY_LABELS[candidate.category]}
          </span>
        </div>
        <p className="line-clamp-2 text-xs text-muted-foreground">{candidate.excerpt}</p>
      </div>
    </label>
  );
}

export interface StoryDocExtractFormProps {
  draftText: string;
  candidates: readonly ExtractedCandidate[];
  onDraftTextChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onScanDraft: () => void;
  onToggleCandidate: (id: string, checked: boolean) => void;
}

export function StoryDocExtractForm({
  draftText,
  candidates,
  onDraftTextChange,
  onScanDraft,
  onToggleCandidate,
}: StoryDocExtractFormProps) {
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="new-doc-draft-source">Chapter or Scene Excerpt</FieldLabel>
        <Textarea
          id="new-doc-draft-source"
          value={draftText}
          onChange={onDraftTextChange}
          placeholder="Paste paragraphs from your draft to pull out characters, places, or lore..."
          className="min-h-24 resize-none bg-card text-[13px] leading-relaxed"
        />
        <FieldDescription>
          Extracts named characters, locations, and lore candidates for review.
        </FieldDescription>
      </Field>
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={onScanDraft} className="min-h-11 bg-card">
          <BookSearchIcon data-icon="inline-start" aria-hidden="true" />
          Scan Draft
        </Button>
      </div>
      {candidates.length > 0 && (
        <div className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-md border border-border bg-background p-2.5">
          {candidates.map((candidate) => (
            <CandidateRow key={candidate.id} candidate={candidate} onToggle={onToggleCandidate} />
          ))}
        </div>
      )}
    </FieldGroup>
  );
}
