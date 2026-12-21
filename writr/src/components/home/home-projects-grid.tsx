import { ArrowRightIcon, BookOpenIcon, PlusIcon, UploadIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useCallback } from "react";

import type { HomeProjectSummary } from "@/lib/home-overview";
import { DESKTOP_PILL_SPRING, INSTANT_TRANSITION } from "@/lib/motion";

const CARD_BASE_CLASS =
  "group flex min-h-56 w-full flex-col justify-between rounded-none border border-foreground/12 bg-card p-5 text-left transition-[border-color,background-color] duration-120 ease-out outline-none select-none hover:border-foreground/30 hover:bg-muted/35 active:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

interface HomeProjectCardProps {
  readonly project: HomeProjectSummary;
  readonly onOpenProject: (bookId: string, targetPath: string) => void;
}

function HomeProjectCard({ project, onOpenProject }: HomeProjectCardProps) {
  const reduceMotion = useReducedMotion();

  const handleClick = useCallback(() => {
    onOpenProject(project.book.id, project.targetPath);
  }, [onOpenProject, project.book.id, project.targetPath]);

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      whileTap={reduceMotion ? undefined : { scale: 0.988 }}
      transition={reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING}
      className={CARD_BASE_CLASS}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase tabular-nums">
            {project.indexLabel} / {project.categoryLabel}
          </span>
          <h3 className="line-clamp-1 text-[18px] leading-snug font-normal tracking-tight text-card-foreground">
            {project.book.title}
          </h3>
        </div>
        <p className="line-clamp-3 text-[13px] leading-6 text-ink-secondary">{project.excerpt}</p>
      </div>

      <div className="mt-4 flex w-full items-center justify-between gap-2 border-t border-foreground/12 pt-3.5">
        <span className="text-[11px] leading-none font-normal text-muted-foreground tabular-nums">
          {project.updatedLabel}
        </span>
        <ArrowRightIcon
          className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-120 group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transform-none"
          strokeWidth={1.6}
          aria-hidden="true"
        />
      </div>
    </motion.button>
  );
}

interface NewProjectCardProps {
  readonly onCreateProject: () => void;
}

function NewProjectCard({ onCreateProject }: NewProjectCardProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onCreateProject}
      whileTap={reduceMotion ? undefined : { scale: 0.988 }}
      transition={reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING}
      className="group flex min-h-56 w-full flex-col justify-between rounded-none border border-dashed border-foreground/20 bg-transparent p-5 text-left transition-[border-color,background-color] duration-120 ease-out outline-none select-none hover:border-primary/65 hover:bg-primary/[0.03] active:bg-primary/[0.06] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase transition-colors group-hover:text-primary">
            + New
          </span>
          <h3 className="text-[18px] leading-snug font-normal tracking-tight text-foreground">
            New project
          </h3>
        </div>
        <p className="text-[13px] leading-6 text-muted-foreground">
          Open a blank manuscript or import an existing draft.
        </p>
      </div>

      <div className="mt-4 flex w-full items-center justify-between gap-2 border-t border-foreground/10 pt-3.5">
        <span className="text-[11px] leading-none font-medium text-foreground transition-colors group-hover:text-primary">
          Create
        </span>
        <PlusIcon
          className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </div>
    </motion.button>
  );
}

export interface HomeProjectsGridProps {
  readonly projects: readonly HomeProjectSummary[];
  readonly onOpenProject: (bookId: string, targetPath: string) => void;
  readonly onCreateProject: () => void;
}

export function HomeProjectsGrid({
  projects,
  onOpenProject,
  onCreateProject,
}: HomeProjectsGridProps) {
  return (
    <section aria-labelledby="home-projects-heading" className="flex flex-col gap-4">
      <h2
        id="home-projects-heading"
        className="text-[16px] leading-snug font-normal tracking-tight text-foreground"
      >
        Your projects
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {projects.map((project) => (
          <HomeProjectCard key={project.book.id} project={project} onOpenProject={onOpenProject} />
        ))}
        <NewProjectCard onCreateProject={onCreateProject} />
      </div>
    </section>
  );
}

export interface FirstRunStarterShelfProps {
  readonly onCreateProject: () => void;
  readonly onImportDraft: () => void;
  readonly onOpenLibrary: () => void;
}

export function FirstRunStarterShelf({
  onCreateProject,
  onImportDraft,
  onOpenLibrary,
}: FirstRunStarterShelfProps) {
  const reduceMotion = useReducedMotion();
  const tapMotion = reduceMotion ? undefined : { scale: 0.988 };
  const transition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING;

  return (
    <section aria-labelledby="home-starters-heading" className="flex flex-col gap-4">
      <h2
        id="home-starters-heading"
        className="text-[16px] leading-snug font-normal tracking-tight text-foreground"
      >
        Ways to begin
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <motion.button
          type="button"
          onClick={onCreateProject}
          whileTap={tapMotion}
          transition={transition}
          className={CARD_BASE_CLASS}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
                01 / Blank manuscript
              </span>
              <h3 className="text-[18px] leading-snug font-normal tracking-tight text-card-foreground">
                Start from Chapter 1
              </h3>
            </div>
            <p className="text-[13px] leading-6 text-ink-secondary">
              Give your book a working title and open directly on a clean page.
            </p>
          </div>
          <div className="mt-4 flex w-full items-center justify-between gap-2 border-t border-foreground/12 pt-3.5">
            <span className="text-[11px] leading-none font-medium text-primary">Create book</span>
            <PlusIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={onImportDraft}
          whileTap={tapMotion}
          transition={transition}
          className={CARD_BASE_CLASS}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
                02 / Import draft
              </span>
              <h3 className="text-[18px] leading-snug font-normal tracking-tight text-card-foreground">
                Bring an existing file
              </h3>
            </div>
            <p className="text-[13px] leading-6 text-ink-secondary">
              Import a .docx, .md, or .txt draft and turn it into your first book.
            </p>
          </div>
          <div className="mt-4 flex w-full items-center justify-between gap-2 border-t border-foreground/12 pt-3.5">
            <span className="text-[11px] leading-none font-normal text-muted-foreground">
              Choose file
            </span>
            <UploadIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={onOpenLibrary}
          whileTap={tapMotion}
          transition={transition}
          className={CARD_BASE_CLASS}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
                03 / Story archive
              </span>
              <h3 className="text-[18px] leading-snug font-normal tracking-tight text-card-foreground">
                Build your Story Library
              </h3>
            </div>
            <p className="text-[13px] leading-6 text-ink-secondary">
              Capture characters, world notes, and research sources before drafting.
            </p>
          </div>
          <div className="mt-4 flex w-full items-center justify-between gap-2 border-t border-foreground/12 pt-3.5">
            <span className="text-[11px] leading-none font-normal text-muted-foreground">
              Open Library
            </span>
            <BookOpenIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </motion.button>
      </div>
    </section>
  );
}
