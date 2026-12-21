import {
  CompassIcon,
  FileCode2Icon,
  FileIcon,
  FileTextIcon,
  GlobeIcon,
  type LucideIcon,
  PanelRightCloseIcon,
  PlusIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useMemo } from "react";
import { type PanelImperativeHandle, type PanelSize, usePanelRef } from "react-resizable-panels";

import { LibraryInspectorPane } from "@/components/library/library-inspector";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  resolveSourceKind,
  SOURCE_KIND_LABELS,
  SOURCES_PANE_MAX_PX,
  SOURCES_PANE_MIN_PX,
  type SourceKind,
  setDockedSourcesPaneOpen,
  setOverlaySourcesPaneOpen,
  setSourcesPaneWidthPx,
  toggleSourcesPane,
  useSourcesPane,
} from "@/lib/library-store";
import { cn } from "@/lib/utils";
import type { LibraryEntry } from "@/types/library";

const CENTER_MIN_PX = 360;

export const SOURCE_KIND_ICONS: Readonly<Record<SourceKind, LucideIcon>> = {
  web: GlobeIcon,
  docx: FileTextIcon,
  md: FileCode2Icon,
  txt: FileIcon,
  research: CompassIcon,
};

interface SourceCardItemProps {
  entry: LibraryEntry;
  selected: boolean;
  onSelect: (id: string) => void;
}

function SourceCardItem({ entry, selected, onSelect }: SourceCardItemProps) {
  const kind = resolveSourceKind(entry);
  const Icon = SOURCE_KIND_ICONS[kind];
  const kindLabel = SOURCE_KIND_LABELS[kind];

  const handleClick = useCallback(() => {
    onSelect(entry.id);
  }, [entry.id, onSelect]);

  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={handleClick}
        className={cn(
          "group flex min-h-14 w-full items-start gap-3 rounded-none border p-3 text-left transition-colors duration-120 ease-out outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
          selected
            ? "border-primary/70 bg-card ring-1 ring-primary/25"
            : "border-border bg-card hover:border-foreground/25 hover:bg-accent/40 active:bg-accent/60",
        )}
      >
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-none border border-border bg-canvas-soft text-muted-foreground group-hover:text-foreground">
          <Icon className="size-3.5" aria-hidden="true" />
          <span className="sr-only">{kindLabel}</span>
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[13px] font-semibold leading-snug text-card-foreground">
            {entry.title}
          </span>
          <span className="truncate text-xs leading-normal text-ink-secondary">
            {entry.excerpt || kindLabel}
          </span>
        </span>
      </button>
    </li>
  );
}

export interface SourcesPanelContentProps {
  sources: readonly LibraryEntry[];
  selectedId: string | null;
  inspectedEntry?: LibraryEntry | null;
  actions: {
    onSelectSource: (id: string) => void;
    onClearInspect?: () => void;
    onAddSource: () => void;
    onCollapsePane: () => void;
  };
}

export function SourcesPanel({
  sources,
  selectedId,
  inspectedEntry = null,
  actions,
}: SourcesPanelContentProps) {
  const handleBack = useCallback(() => {
    actions.onClearInspect?.();
  }, [actions]);

  if (inspectedEntry) {
    return (
      <LibraryInspectorPane
        key={inspectedEntry.id}
        entry={inspectedEntry}
        onBackToSources={handleBack}
        onCollapsePane={actions.onCollapsePane}
      />
    );
  }

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-canvas">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase select-none">
            Sources
          </span>
          <span className="inline-flex items-center rounded-none border border-border/60 bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-muted-foreground tabular-nums">
            {sources.length}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Add source"
                  onClick={actions.onAddSource}
                  className="relative size-8 rounded-none text-muted-foreground transition-colors duration-120 ease-out after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.07] hover:text-foreground active:bg-foreground/[0.12]"
                />
              }
            >
              <PlusIcon className="size-4" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Add Source</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Collapse sources panel"
                  onClick={actions.onCollapsePane}
                  className="relative size-8 rounded-none text-muted-foreground transition-colors duration-120 ease-out after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.07] hover:text-foreground active:bg-foreground/[0.12]"
                />
              }
            >
              <PanelRightCloseIcon className="size-4" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Collapse Sources</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {sources.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-4 py-10 text-center">
            <div className="flex size-10 items-center justify-center rounded-none border border-border/60 bg-canvas-soft text-muted-foreground">
              <CompassIcon className="size-4" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold text-foreground">No saved sources</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Save research notes, web articles, or local documents to reference here.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onAddSource}
              className="relative h-9 rounded-none border-border/80 bg-transparent px-4 shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-foreground/[0.07] active:bg-foreground/[0.12]"
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Add Source
            </Button>
          </div>
        ) : (
          <ul aria-label="Saved sources" className="flex flex-col gap-2">
            {sources.map((entry) => (
              <SourceCardItem
                key={entry.id}
                entry={entry}
                selected={entry.id === selectedId}
                onSelect={actions.onSelectSource}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function useSourcesPanelController() {
  const panelRef = usePanelRef();
  const pane = useSourcesPane();
  const effectiveOpen = pane.mode === "overlay" ? pane.overlayOpen : pane.open;

  const ensureOpen = useCallback(() => {
    if (pane.mode === "overlay") {
      setOverlaySourcesPaneOpen(true);
      return;
    }
    const panel = panelRef.current;
    if (panel?.isCollapsed()) {
      panel.expand();
    }
    setDockedSourcesPaneOpen(true);
  }, [pane.mode, panelRef]);

  const toggle = useCallback(() => {
    if (pane.mode === "overlay") {
      toggleSourcesPane();
      return;
    }
    const panel = panelRef.current;
    if (!panel) {
      toggleSourcesPane();
      return;
    }
    if (panel.isCollapsed()) {
      panel.expand();
      setDockedSourcesPaneOpen(true);
    } else {
      panel.collapse();
      setDockedSourcesPaneOpen(false);
    }
  }, [pane.mode, panelRef]);

  return { panelRef, effectiveOpen, ensureOpen, toggle };
}

export interface SourcesSplitWorkspaceProps {
  panelRef: React.RefObject<PanelImperativeHandle | null>;
  state: {
    sources: readonly LibraryEntry[];
    selectedId: string | null;
    inspectedEntry?: LibraryEntry | null;
  };
  actions: {
    onSelectSource: (id: string) => void;
    onClearInspect?: () => void;
    onAddSource: () => void;
  };
  children: ReactNode;
}

export function SourcesSplitWorkspace({
  panelRef,
  state,
  actions,
  children,
}: SourcesSplitWorkspaceProps) {
  const { open, overlayOpen, widthPx, mode } = useSourcesPane();
  const { sources, selectedId, inspectedEntry = null } = state;

  const handleResize = useCallback((panelSize: PanelSize) => {
    const px = Math.round(panelSize.inPixels);
    const isOpen = px > 0;
    setDockedSourcesPaneOpen(isOpen);
    if (px >= SOURCES_PANE_MIN_PX) {
      setSourcesPaneWidthPx(px);
    }
  }, []);

  const handleCollapseDocked = useCallback(() => {
    const panel = panelRef.current;
    if (panel && !panel.isCollapsed()) {
      panel.collapse();
    }
    setDockedSourcesPaneOpen(false);
  }, [panelRef]);

  const handleDismissOverlay = useCallback(() => {
    setOverlaySourcesPaneOpen(false);
  }, []);

  const dockedActions = useMemo(
    () => ({ ...actions, onCollapsePane: handleCollapseDocked }),
    [actions, handleCollapseDocked],
  );

  const overlayActions = useMemo(
    () => ({ ...actions, onCollapsePane: handleDismissOverlay }),
    [actions, handleDismissOverlay],
  );

  if (mode === "overlay") {
    return (
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {children}
        <Sheet open={overlayOpen} onOpenChange={setOverlaySourcesPaneOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="top-(--titlebar-height)! h-[calc(100dvh-var(--titlebar-height))]! w-96 max-w-[90vw] gap-0 border-s border-border/60 bg-canvas p-0"
          >
            <SheetTitle className="sr-only">Sources</SheetTitle>
            <SheetDescription className="sr-only">
              Browse saved research sources and reference documents.
            </SheetDescription>
            <SourcesPanel
              sources={sources}
              selectedId={selectedId}
              inspectedEntry={inspectedEntry}
              actions={overlayActions}
            />
          </SheetContent>
        </Sheet>
      </div>
    );
  }

  return (
    <ResizablePanelGroup
      orientation="horizontal"
      className="min-h-0 flex-1 [&:not([data-resizing])>[data-panel]]:transition-[flex-grow] [&:not([data-resizing])>[data-panel]]:duration-200 [&:not([data-resizing])>[data-panel]]:ease-out motion-reduce:[&>[data-panel]]:transition-none"
    >
      <ResizablePanel id="workspace-center-canvas" minSize={CENTER_MIN_PX}>
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">{children}</div>
      </ResizablePanel>

      <ResizableHandle
        aria-label="Resize sources panel"
        className={cn(
          "transition-colors duration-120 before:pointer-events-none before:absolute before:inset-y-0 before:start-1/2 before:w-px before:-translate-x-1/2 before:transition-colors before:duration-120 after:w-2.5 data-[separator=hover]:before:w-0.5 data-[separator=hover]:before:bg-foreground/30 data-[separator=focus]:before:w-0.5 data-[separator=focus]:before:bg-foreground/45 data-[separator=active]:before:w-0.5 data-[separator=active]:before:bg-foreground/60",
          open ? "bg-border/60" : "bg-transparent",
        )}
      />

      <ResizablePanel
        id="workspace-sources-panel"
        panelRef={panelRef}
        defaultSize={open ? widthPx : 0}
        minSize={SOURCES_PANE_MIN_PX}
        maxSize={SOURCES_PANE_MAX_PX}
        collapsible
        collapsedSize={0}
        groupResizeBehavior="preserve-pixel-size"
        onResize={handleResize}
      >
        <aside
          aria-label="Saved sources"
          aria-hidden={!open}
          inert={!open}
          className="h-full w-full overflow-hidden bg-canvas"
        >
          <SourcesPanel
            sources={sources}
            selectedId={selectedId}
            inspectedEntry={inspectedEntry}
            actions={dockedActions}
          />
        </aside>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
