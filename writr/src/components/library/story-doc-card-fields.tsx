import type * as React from "react";
import type * as v from "valibot";

import {
  buildExcerptFromContent,
  categoryToGroup,
  type ExtractedCandidate,
  type NewStoryDocSchema,
} from "@/components/library/story-doc-draft";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { LibraryEntry } from "@/types/library";

export function buildEntriesFromCandidates(
  approved: readonly ExtractedCandidate[],
): LibraryEntry[] {
  return approved.map((item, idx) => ({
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
}

export function buildSingleEntry(parsed: v.InferOutput<typeof NewStoryDocSchema>): LibraryEntry {
  return {
    id: `lib-${Date.now()}`,
    ownerId: "local",
    title: parsed.title,
    category: parsed.category,
    excerpt: buildExcerptFromContent(parsed.content),
    content: parsed.content,
    tags: parsed.tags,
    group: categoryToGroup(parsed.category),
    assistantStatus: "ready",
    chunkCount: parsed.content ? 1 : 0,
    updatedAt: "Just now",
  };
}

export interface CardFieldsSectionProps {
  showPreviewBadge: boolean;
  values: { title: string; content: string; tagsText: string };
  handlers: {
    onTitleChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
    onContentChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
    onTagsChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  };
}

export function CardFieldsSection({ showPreviewBadge, values, handlers }: CardFieldsSectionProps) {
  return (
    <>
      {showPreviewBadge && <Separator />}
      <FieldGroup className="rounded-lg border border-border bg-card p-4">
        {showPreviewBadge && (
          <span className="text-xs font-medium text-muted-foreground">
            Preview (editable before saving)
          </span>
        )}
        <Field>
          <FieldLabel htmlFor="new-doc-title">Title</FieldLabel>
          <Input
            id="new-doc-title"
            value={values.title}
            onChange={handlers.onTitleChange}
            placeholder="e.g. The Ferryman"
            className="min-h-11 bg-background text-[13px]"
          />
          <FieldDescription>Short name used to match mentions across chapters.</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="new-doc-notes">Notes</FieldLabel>
          <Textarea
            id="new-doc-notes"
            value={values.content}
            onChange={handlers.onContentChange}
            placeholder="Write details, background lore, or editorial notes..."
            className="min-h-24 resize-none bg-background text-[13px] leading-relaxed"
          />
          <FieldDescription>Canon facts, character voice, or world rules.</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="new-doc-tags">Tags</FieldLabel>
          <Input
            id="new-doc-tags"
            value={values.tagsText}
            onChange={handlers.onTagsChange}
            placeholder="harbor, act-1"
            className="min-h-11 bg-background text-xs"
          />
          <FieldDescription>Separate multiple tags with commas.</FieldDescription>
        </Field>
      </FieldGroup>
    </>
  );
}
