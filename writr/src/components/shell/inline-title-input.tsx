import { type ChangeEvent, type KeyboardEvent, useCallback, useRef, useState } from "react";
import * as v from "valibot";

import { cn } from "@/lib/utils";

const InlineTitleSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120));

export interface InlineTitleInputProps {
  initialValue?: string;
  placeholder: string;
  ariaLabel: string;
  onCommit: (title: string) => void;
  onCancel: () => void;
  className?: string;
}

/** Obsidian-style inline input: focuses & selects on mount, commits on Enter/blur, cancels on Esc. */
export function InlineTitleInput({
  initialValue = "",
  placeholder,
  ariaLabel,
  onCommit,
  onCancel,
  className,
}: InlineTitleInputProps) {
  const [value, setValue] = useState(initialValue);
  const doneRef = useRef(false);

  const focusRef = useCallback((node: HTMLInputElement | null) => {
    if (!node) return;
    node.focus();
    node.select();
  }, []);

  const commit = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const parsed = v.safeParse(InlineTitleSchema, value);
    if (parsed.success) {
      onCommit(parsed.output);
    } else {
      onCancel();
    }
  }, [onCancel, onCommit, value]);

  const cancel = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCancel();
  }, [onCancel]);

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setValue(event.currentTarget.value);
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      }
    },
    [cancel, commit],
  );

  return (
    <input
      ref={focusRef}
      type="text"
      aria-label={ariaLabel}
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={commit}
      className={cn(
        "h-9 w-full min-w-0 rounded-none border border-primary bg-card px-3 text-[13px] font-medium text-foreground outline-none ring-2 ring-ring/25 placeholder:font-normal placeholder:text-muted-foreground",
        className,
      )}
    />
  );
}
