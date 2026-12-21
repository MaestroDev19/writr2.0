import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  PlusIcon,
  SearchIcon,
  UploadIcon,
} from "lucide-react";
import { useCallback } from "react";
import * as v from "valibot";

import {
  SHARP_KBD,
  SHARP_MENU_CONTENT,
  SHARP_MENU_ITEM,
  SIDEBAR_FOCUS_RING,
} from "@/components/shell/menu-styles";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ShortcutKbd } from "@/components/ui/shortcut-kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSettings } from "@/contexts/settings-context";
import { formatBracketShortcut, getDesktopPlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import type { Book } from "@/types";
import type { AiEngineConfig } from "@/types/agent";

const AssistantModeSchema = v.picklist(["off", "local", "cloud"]);
type AssistantMode = v.InferOutput<typeof AssistantModeSchema>;

const MODE_SUMMARY: Readonly<Record<AssistantMode, string>> = {
  off: "Assistant: Off",
  local: "Assistant: Local",
  cloud: "Assistant: Cloud",
};

function resolveAssistantMode(config: AiEngineConfig): AssistantMode {
  return config.enabled === false ? "off" : config.activeMode;
}

function isLocalModelInstalled(modelName: string, installedModels: readonly string[]): boolean {
  const target = modelName.trim().toLowerCase();
  if (!target) return false;
  return installedModels.some((name) => name === target || name.startsWith(`${target}:`));
}

function resolveAssistantStatus(
  mode: AssistantMode,
  isReady: boolean,
): { statusLabel: string; dotClass: string } {
  if (mode === "off") {
    return { statusLabel: "Off", dotClass: "bg-muted-foreground/50" };
  }
  return isReady
    ? { statusLabel: "Ready", dotClass: "bg-sticker-green" }
    : { statusLabel: "Setup needed", dotClass: "bg-sticker-orange" };
}

/** 247studio bracketed shortcut label: [ CTRL 2 ] on Windows/Linux, [ ⌘2 ] on macOS */
export function BracketShortcut({ keys }: { keys: readonly string[] }) {
  const label = formatBracketShortcut(keys, getDesktopPlatform());
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-[10px] leading-none font-normal tracking-[0.06em] text-muted-foreground uppercase select-none">
      <span className="text-foreground/35">[</span>
      <span>{label}</span>
      <span className="text-foreground/35">]</span>
    </span>
  );
}

interface BookSwitcherMenuProps {
  books: readonly Book[];
  activeBook: Book | null;
  onSelectBook: (bookId: string) => void;
  onNewBook: () => void;
}

export function BookSwitcherMenu({
  books,
  activeBook,
  onSelectBook,
  onNewBook,
}: BookSwitcherMenuProps) {
  const handleValueChange = useCallback(
    (nextValue: unknown) => {
      if (typeof nextValue === "string") onSelectBook(nextValue);
    },
    [onSelectBook],
  );

  if (!activeBook) {
    return (
      <div className="flex flex-col gap-2">
        <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
          Book
        </span>
        <button
          type="button"
          onClick={onNewBook}
          className={cn(
            "group flex w-full items-center justify-between gap-2 rounded-none border border-dashed border-foreground/20 px-3 py-2.5 text-left text-[13px] font-normal text-sidebar-foreground transition-colors duration-120 hover:border-primary/65 hover:bg-primary/[0.04]",
            SIDEBAR_FOCUS_RING,
          )}
        >
          <span>Create first book</span>
          <PlusIcon
            className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
        Book
      </span>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label={`Active book: ${activeBook.title}. Switch book`}
              className={cn(
                "group flex w-full items-center justify-between gap-2 rounded-none py-0.5 text-left transition-opacity duration-120 hover:opacity-75",
                SIDEBAR_FOCUS_RING,
              )}
            />
          }
        >
          <span className="truncate text-[22px] leading-tight font-normal tracking-tight text-sidebar-foreground">
            {activeBook.title}
          </span>
          <ChevronDownIcon
            className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-sidebar-foreground"
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </DropdownMenuTrigger>

        <DropdownMenuContent
          side="right"
          align="start"
          sideOffset={8}
          className={cn("w-56 p-1.5", SHARP_MENU_CONTENT)}
        >
          {books.length > 0 && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-medium tracking-[0.08em] text-foreground uppercase">
                  Books
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuRadioGroup value={activeBook.id} onValueChange={handleValueChange}>
                  {books.map((book) => {
                    const isActive = book.id === activeBook.id;
                    return (
                      <DropdownMenuRadioItem
                        key={book.id}
                        value={book.id}
                        className={cn(
                          SHARP_MENU_ITEM,
                          "pe-2 [&>[data-slot=dropdown-menu-radio-item-indicator]]:hidden",
                          isActive
                            ? "bg-foreground/[0.06] font-medium text-foreground"
                            : "font-normal text-muted-foreground",
                        )}
                      >
                        {isActive && (
                          <span className="shrink-0 text-[10px] leading-none" aria-hidden="true">
                            ▸
                          </span>
                        )}
                        <span className="truncate">{book.title}</span>
                        {isActive && (
                          <span className="ms-auto shrink-0 text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase">
                            Active
                          </span>
                        )}
                      </DropdownMenuRadioItem>
                    );
                  })}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator className="my-1.5" />
            </>
          )}
          <DropdownMenuGroup>
            <DropdownMenuItem
              className={cn(SHARP_MENU_ITEM, "justify-between text-foreground")}
              onClick={onNewBook}
            >
              <span>New book</span>
              <ArrowRightIcon
                className="ms-auto size-3.5 text-muted-foreground"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export interface SidebarUtilityHeaderProps {
  readonly hasActiveBook: boolean;
  readonly onGoHome: () => void;
  readonly onImportChapter: () => void;
  readonly onOpenSearch: () => void;
}

export function SidebarUtilityHeader({
  hasActiveBook,
  onGoHome,
  onImportChapter,
  onOpenSearch,
}: SidebarUtilityHeaderProps) {
  return (
    <div className="flex h-8 w-full items-center justify-between gap-2">
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={onGoHome}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-none px-0 text-[11px] leading-none font-medium tracking-[0.06em] text-sidebar-foreground uppercase transition-opacity duration-120 hover:opacity-70",
                SIDEBAR_FOCUS_RING,
              )}
            />
          }
        >
          <ArrowLeftIcon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Home</span>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <span>Studio Home</span>
          <ShortcutKbd keys={["mod", "0"]} className={SHARP_KBD} />
        </TooltipContent>
      </Tooltip>

      <div className="-me-2 flex items-center gap-1">
        {hasActiveBook && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Import chapter into book"
                  onClick={onImportChapter}
                  className={cn(
                    "relative size-8 rounded-none text-muted-foreground after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.06] hover:text-sidebar-foreground active:bg-foreground/[0.1]",
                    SIDEBAR_FOCUS_RING,
                  )}
                />
              }
            >
              <UploadIcon className="size-4" strokeWidth={1.6} aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Import chapter (.docx, .md, .txt)</TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Search drafts and canon"
                onClick={onOpenSearch}
                className={cn(
                  "relative size-8 rounded-none text-muted-foreground after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.06] hover:text-sidebar-foreground active:bg-foreground/[0.1]",
                  SIDEBAR_FOCUS_RING,
                )}
              />
            }
          >
            <SearchIcon className="size-4" strokeWidth={1.6} aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Search</span>
            <ShortcutKbd keys={["mod", "K"]} className={SHARP_KBD} />
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

export function SidebarAssistantMenu() {
  const { aiSettings, isAiLoaded, isOllamaUp, ollamaStatus, saveAi } = useSettings();
  const mode = resolveAssistantMode(aiSettings);

  const localReady =
    isOllamaUp && isLocalModelInstalled(aiSettings.local.model, ollamaStatus?.models ?? []);
  const cloudReady =
    isAiLoaded && aiSettings.cloud.hasApiKey && aiSettings.cloud.model.trim().length > 0;
  const isReady = mode === "local" ? localReady : cloudReady;
  const { statusLabel, dotClass } = resolveAssistantStatus(mode, isReady);

  const handleModeChange = useCallback(
    (nextValue: unknown) => {
      const parsed = v.safeParse(AssistantModeSchema, nextValue);
      if (!parsed.success || parsed.output === mode) return;
      saveAi(
        parsed.output === "off"
          ? { ...aiSettings, enabled: false }
          : { ...aiSettings, enabled: true, activeMode: parsed.output },
      );
    },
    [aiSettings, mode, saveAi],
  );

  return (
    <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
      <span className="hidden items-center gap-1.5 sm:inline-flex">
        <span className="size-1.5 shrink-0 rounded-full bg-sticker-green" aria-hidden="true" />
        <span className="text-foreground">Local vault</span>
      </span>

      <span aria-hidden="true" className="hidden h-3 w-px bg-foreground/12 sm:block" />

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="relative h-7 rounded-none border border-foreground/12 bg-transparent px-2 text-[11px] font-medium text-foreground shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-foreground/[0.07] active:bg-foreground/[0.12] aria-expanded:bg-foreground/[0.1] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            />
          }
        >
          <span className={cn("size-1.5 shrink-0 rounded-full", dotClass)} aria-hidden="true" />
          <span>{MODE_SUMMARY[mode]}</span>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          side="bottom"
          sideOffset={6}
          className={cn("w-56 p-1.5", SHARP_MENU_CONTENT)}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex items-center justify-between gap-2 px-2 py-1.5">
              <span className="text-[10px] font-medium tracking-[0.08em] text-foreground uppercase">
                Assistant
              </span>
              <span className="flex items-center gap-1.5 text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase">
                <span className={cn("size-1.5 rounded-full", dotClass)} aria-hidden="true" />
                {statusLabel}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuRadioGroup value={mode} onValueChange={handleModeChange}>
              {(
                [
                  { value: "off", label: "Off" },
                  { value: "local", label: "Local" },
                  { value: "cloud", label: "Cloud" },
                ] as const
              ).map((option) => {
                const isSelected = mode === option.value;
                return (
                  <DropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                    className={cn(
                      SHARP_MENU_ITEM,
                      "pe-2 [&>[data-slot=dropdown-menu-radio-item-indicator]]:hidden",
                      isSelected
                        ? "bg-foreground/[0.06] font-medium text-foreground"
                        : "font-normal text-muted-foreground",
                    )}
                  >
                    {isSelected && (
                      <span className="shrink-0 text-[10px] leading-none" aria-hidden="true">
                        ▸
                      </span>
                    )}
                    <span>{option.label}</span>
                    {isSelected && (
                      <span className="ms-auto shrink-0 text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase">
                        Active
                      </span>
                    )}
                  </DropdownMenuRadioItem>
                );
              })}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <span className="hidden tracking-[0.019em] text-muted-foreground lg:inline">
        {mode === "off" ? "Human Written" : "AI-assisted"}
      </span>
    </div>
  );
}
