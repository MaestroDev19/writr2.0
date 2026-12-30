import { ArrowRightIcon } from "lucide-react";
import type * as React from "react";

import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

export interface StoryDocAiFormProps {
  roughNotes: string;
  onRoughNotesChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onDraftCard: () => void;
}

export function StoryDocAiForm({
  roughNotes,
  onRoughNotesChange,
  onDraftCard,
}: StoryDocAiFormProps) {
  return (
    <Field className="gap-2">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="new-doc-rough-notes" className="text-[13px] font-medium">
          Rough Notes
        </FieldLabel>
        <button
          type="button"
          onClick={onDraftCard}
          className="inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-[11px] leading-none font-medium tracking-[0.06em] text-foreground uppercase transition-opacity duration-120 outline-none hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <span>Draft card</span>
          <ArrowRightIcon className="size-3" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <Textarea
        id="new-doc-rough-notes"
        value={roughNotes}
        onChange={onRoughNotesChange}
        placeholder="The Ferryman only speaks on tide bells, carries a brass tally-slate, owes a debt to Ivo Vane..."
        className="min-h-28 resize-none rounded-md border-foreground/12 bg-card px-3.5 py-3 text-[13px] leading-relaxed shadow-none"
      />
    </Field>
  );
}
