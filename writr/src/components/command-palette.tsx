import { Command as CommandPrimitive } from "cmdk";
import { useCallback, useRef } from "react";

import { BracketShortcut } from "@/components/shell/sidebar-menus";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  type CommandDescriptor,
  type CommandId,
  executeCommand,
  getCommandShortcut,
  WORKSPACE_COMMANDS,
} from "@/lib/commands";
import { type ThemePreference, useThemePreference } from "@/lib/theme-store";

const PALETTE_COMMANDS = WORKSPACE_COMMANDS.filter((cmd) => cmd.showInPalette);

function isThemeCommandChecked(id: CommandId, preference: ThemePreference): boolean {
  if (id === "theme-system") return preference === "system";
  if (id === "theme-light") return preference === "light";
  if (id === "theme-dark") return preference === "dark";
  return false;
}

interface PaletteItemRowProps {
  command: CommandDescriptor;
  index: number;
  checked?: boolean;
  onRun: (id: CommandId) => void;
}

function PaletteItemRow({ command, index, checked = false, onRun }: PaletteItemRowProps) {
  const handleSelect = useCallback(() => {
    onRun(command.id);
  }, [command.id, onRun]);

  const indexLabel = String(index + 1).padStart(2, "0");

  return (
    <CommandPrimitive.Item
      value={`${command.label} ${command.keywords.join(" ")}`}
      data-checked={checked || undefined}
      onSelect={handleSelect}
      className="group/cmd flex cursor-default items-center gap-3 border-b border-foreground/10 px-1 py-3 text-[13px] outline-hidden select-none last:border-b-0"
    >
      <span className="w-5 shrink-0 text-[11px] font-normal text-muted-foreground tabular-nums">
        {indexLabel}
      </span>

      <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-normal text-muted-foreground group-data-[selected=true]/cmd:font-medium group-data-[selected=true]/cmd:text-foreground">
        <span
          className="hidden shrink-0 text-[11px] leading-none text-foreground group-data-[selected=true]/cmd:inline"
          aria-hidden="true"
        >
          ▸
        </span>
        <span className="truncate">{command.label}</span>
      </span>

      {checked ? (
        <span className="shrink-0 text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase">
          Active
        </span>
      ) : (
        <BracketShortcut keys={getCommandShortcut(command.id) ?? ["enter"]} />
      )}
    </CommandPrimitive.Item>
  );
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const { preference } = useThemePreference();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleRunCommand = useCallback((id: CommandId) => {
    executeCommand(id);
  }, []);

  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        initialFocus={inputRef}
        className="top-[18%] max-w-lg translate-y-0 gap-0 overflow-hidden rounded-2xl border border-foreground/12 bg-card p-6 shadow-lg ring-0 sm:max-w-lg"
      >
        <DialogDescription className="sr-only">
          Jump to chapters, cards, views, or toggle appearance.
        </DialogDescription>

        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
              Command palette
            </span>
            <DialogTitle className="text-[20px] leading-snug font-normal tracking-tight text-foreground">
              Jump to chapter, card, or action
            </DialogTitle>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close command palette"
            className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-sm px-1.5 py-1 transition-opacity duration-120 hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
          >
            <BracketShortcut keys={["Esc"]} />
          </button>
        </div>

        <CommandPrimitive
          label="Command palette"
          className="flex w-full flex-col overflow-hidden bg-transparent text-foreground"
        >
          <CommandPrimitive.Input
            ref={inputRef}
            autoFocus
            aria-label="Search chapters, cards, or actions"
            placeholder="Search chapters, cards, or actions..."
            className="h-11 w-full rounded-md border border-foreground/15 bg-card px-3.5 text-[14px] text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />

          <CommandPrimitive.List
            aria-label="Suggestions"
            className="no-scrollbar mt-4 max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto border-t border-foreground/10 outline-none"
          >
            <CommandPrimitive.Empty className="py-8 text-center text-[13px] text-muted-foreground">
              No matching commands.
            </CommandPrimitive.Empty>

            <CommandPrimitive.Group>
              {PALETTE_COMMANDS.map((cmd, index) => (
                <PaletteItemRow
                  key={cmd.id}
                  command={cmd}
                  index={index}
                  checked={isThemeCommandChecked(cmd.id, preference)}
                  onRun={handleRunCommand}
                />
              ))}
            </CommandPrimitive.Group>
          </CommandPrimitive.List>
        </CommandPrimitive>
      </DialogContent>
    </Dialog>
  );
}
