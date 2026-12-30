import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckCircle2Icon, GripVerticalIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useCallback, useMemo } from "react";

import { InlineTitleInput } from "@/components/shell/inline-title-input";
import { SIDEBAR_FOCUS_RING } from "@/components/shell/menu-styles";
import { NumberTicker } from "@/components/shell/number-ticker";
import { BracketShortcut } from "@/components/shell/sidebar-menus";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getRenameShortcut, isRenameShortcut } from "@/lib/commands";
import { countWords, isSummarized } from "@/lib/manuscript-store";
import { getDesktopPlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import type { Page } from "@/types";

const ROW_SELECTOR = "[data-tree-row]";
const ROOT_SELECTOR = "[data-tree-root]";

/** Resolves which row should take focus for an arrow/Home/End key, or null when not handled. */
export function nextRowIndex(key: string, current: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case "ArrowDown":
      return Math.min(current + 1, count - 1);
    case "ArrowUp":
      return Math.max(current - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

function formatIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export interface ChapterRowActions {
  readonly onOpen: (page: Page) => void;
  readonly onStartRename: (page: Page) => void;
  readonly onCommitRename: (pageId: string, title: string) => void;
  readonly onCancelEdit: () => void;
  readonly onDelete: (page: Page) => void;
  readonly onToggleSummarized: (page: Page) => void;
}

interface ChapterRowProps {
  index: number;
  page: Page;
  active: boolean;
  isRenaming: boolean;
  actions: ChapterRowActions;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  dragHandle?: ReactNode;
}

function ChapterRow({
  index,
  page,
  active,
  isRenaming,
  actions,
  onKeyDown,
  dragHandle,
}: ChapterRowProps) {
  const words = useMemo(() => countWords(page.content), [page.content]);
  const summarized = isSummarized(page);
  const checkpointLabel = summarized ? "Checkpoint summarized" : "Checkpoint not summarized";

  const handleClick = useCallback(() => {
    actions.onOpen(page);
  }, [actions, page]);

  const handleRename = useCallback(() => {
    actions.onStartRename(page);
  }, [actions, page]);

  const handleCommitRename = useCallback(
    (title: string) => {
      actions.onCommitRename(page.id, title);
    },
    [actions, page.id],
  );

  const handleToggleSummarized = useCallback(() => {
    actions.onToggleSummarized(page);
  }, [actions, page]);

  const handleDelete = useCallback(() => {
    actions.onDelete(page);
  }, [actions, page]);

  const handleButtonKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isRenameShortcut(event, getDesktopPlatform())) {
        event.preventDefault();
        actions.onStartRename(page);
        return;
      }
      onKeyDown(event);
    },
    [actions, onKeyDown, page],
  );

  if (isRenaming) {
    return (
      <div className="border-b border-foreground/10 py-1.5">
        <InlineTitleInput
          key={`rename-${page.id}`}
          initialValue={page.title}
          placeholder="Chapter title"
          ariaLabel={`Rename ${page.title}`}
          onCommit={handleCommitRename}
          onCancel={actions.onCancelEdit}
        />
      </div>
    );
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <div className="group/row relative flex items-center border-b border-foreground/10">
            {dragHandle}
            <button
              type="button"
              data-tree-row=""
              data-chapter-id={page.id}
              data-active-chapter={active ? "" : undefined}
              aria-current={active ? "page" : undefined}
              onClick={handleClick}
              onDoubleClick={handleRename}
              onKeyDown={handleButtonKeyDown}
              className={cn(
                "relative flex h-11 w-full items-center justify-between gap-2 rounded-sm px-0 text-left text-[14px] leading-none transition-colors duration-120 ease-out select-none",
                SIDEBAR_FOCUS_RING,
                active
                  ? "font-medium text-sidebar-foreground"
                  : "font-normal text-muted-foreground hover:text-sidebar-foreground",
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex w-5 shrink-0 items-center text-[11px] leading-none font-normal text-muted-foreground tabular-nums">
                  {formatIndex(index)}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center text-[10px] leading-none text-sidebar-foreground"
                  >
                    ▸
                  </span>
                )}
                <span className="truncate leading-normal">{page.title}</span>
              </span>

              <span className="flex shrink-0 items-center gap-1.5 opacity-0 transition-opacity duration-120 group-hover/row:opacity-100 group-focus-within/row:opacity-100">
                <NumberTicker value={words} className="text-[10px] text-muted-foreground" />
                <span
                  role="img"
                  aria-label={checkpointLabel}
                  title={checkpointLabel}
                  className={cn(
                    "size-1.5 rounded-full",
                    summarized ? "bg-sidebar-foreground" : "border border-muted-foreground/70",
                  )}
                />
              </span>
            </button>
          </div>
        }
      />

      <ContextMenuContent>
        <ContextMenuItem onClick={handleRename}>
          <PencilIcon aria-hidden="true" />
          <span>Rename</span>
          <span className="ms-auto ps-3">
            <BracketShortcut keys={getRenameShortcut()} />
          </span>
        </ContextMenuItem>
        <ContextMenuItem onClick={handleToggleSummarized}>
          <CheckCircle2Icon aria-hidden="true" />
          <span>{summarized ? "Mark as unsummarized" : "Mark as summarized"}</span>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onClick={handleDelete}>
          <Trash2Icon aria-hidden="true" />
          <span>Delete</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

interface SortableChapterItemProps {
  index: number;
  page: Page;
  active: boolean;
  isRenaming: boolean;
  actions: ChapterRowActions;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function SortableChapterItem({
  index,
  page,
  active,
  isRenaming,
  actions,
  onKeyDown,
}: SortableChapterItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: page.id,
    disabled: isRenaming,
  });

  const style = useMemo(
    () => ({
      transform: CSS.Transform.toString(transform),
      transition,
    }),
    [transform, transition],
  );

  const dragHandle = isRenaming ? undefined : (
    <button
      type="button"
      aria-label={`Reorder ${page.title}`}
      className={cn(
        "absolute -start-3.5 z-20 flex size-5 cursor-grab items-center justify-center rounded-xs text-muted-foreground opacity-0 transition-opacity duration-120 group-hover/row:opacity-100 focus-visible:opacity-100 active:cursor-grabbing",
        SIDEBAR_FOCUS_RING,
      )}
      {...attributes}
      {...listeners}
    >
      <GripVerticalIcon className="size-3" aria-hidden="true" />
    </button>
  );

  return (
    <li ref={setNodeRef} style={style} className={cn(isDragging && "z-30 opacity-60")}>
      <ChapterRow
        index={index}
        page={page}
        active={active}
        isRenaming={isRenaming}
        actions={actions}
        onKeyDown={onKeyDown}
        dragHandle={dragHandle}
      />
    </li>
  );
}

interface HeaderIconButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
}

function HeaderIconButton({ label, onClick, children }: HeaderIconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            onClick={onClick}
            className={cn(
              "relative size-7 rounded-sm text-muted-foreground after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.06] hover:text-sidebar-foreground active:bg-foreground/[0.1]",
              SIDEBAR_FOCUS_RING,
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export interface ManuscriptTreeEditState {
  readonly creatingChapter: boolean;
  readonly renamingPageId: string | null;
}

export interface ManuscriptTreeActions extends ChapterRowActions {
  readonly onStartNewChapter: () => void;
  readonly onCommitNewChapter: (title: string) => void;
  readonly onReorder: (orderedIds: readonly string[]) => void;
}

export interface ManuscriptTreeProps {
  chapters: readonly Page[];
  activePageId: string | null;
  editState: ManuscriptTreeEditState;
  actions: ManuscriptTreeActions;
}

export function ManuscriptTree({
  chapters,
  activePageId,
  editState,
  actions,
}: ManuscriptTreeProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const chapterIds = useMemo(() => chapters.map((page) => page.id), [chapters]);

  const handleRowKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    const root = event.currentTarget.closest(ROOT_SELECTOR);
    if (!root) return;
    const rows = Array.from(root.querySelectorAll<HTMLElement>(ROW_SELECTOR));
    const current = rows.indexOf(event.currentTarget);
    if (current === -1) return;
    const next = nextRowIndex(event.key, current, rows.length);
    if (next === null) return;
    event.preventDefault();
    rows[next]?.focus();
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = chapterIds.indexOf(String(active.id));
      const newIndex = chapterIds.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return;
      actions.onReorder(arrayMove(chapterIds, oldIndex, newIndex));
    },
    [actions, chapterIds],
  );

  const showList = chapters.length > 0 || editState.creatingChapter;

  return (
    <div data-tree-root="" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4">
      <section aria-label="Chapters" className="flex flex-col">
        <div className="flex h-7 items-center justify-between border-b border-foreground/12 pb-3">
          <h2 className="text-[11px] leading-none font-medium tracking-[0.08em] text-sidebar-foreground uppercase select-none">
            Chapters
          </h2>
          <div className="-me-1.5 flex items-center">
            <HeaderIconButton label="New Chapter" onClick={actions.onStartNewChapter}>
              <PlusIcon className="size-4" strokeWidth={1.6} aria-hidden="true" />
            </HeaderIconButton>
          </div>
        </div>

        {showList ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={chapterIds} strategy={verticalListSortingStrategy}>
              <ul className="flex flex-col">
                {chapters.map((page, index) => (
                  <SortableChapterItem
                    key={page.id}
                    index={index}
                    page={page}
                    active={page.id === activePageId}
                    isRenaming={editState.renamingPageId === page.id}
                    actions={actions}
                    onKeyDown={handleRowKeyDown}
                  />
                ))}
                {editState.creatingChapter && (
                  <li className="border-b border-foreground/10 py-1.5">
                    <InlineTitleInput
                      key="new-chapter"
                      placeholder={`Chapter ${chapters.length + 1}`}
                      ariaLabel="New chapter title"
                      onCommit={actions.onCommitNewChapter}
                      onCancel={actions.onCancelEdit}
                    />
                  </li>
                )}
              </ul>
            </SortableContext>
          </DndContext>
        ) : (
          <p className="py-5 text-xs leading-relaxed tracking-[0.019em] text-muted-foreground select-none">
            No chapters yet. Click <span className="font-medium text-sidebar-foreground">+</span>{" "}
            above to start one.
          </p>
        )}
      </section>
    </div>
  );
}
