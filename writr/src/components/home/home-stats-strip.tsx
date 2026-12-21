import type { HomeStats } from "@/lib/home-overview";
import { cn } from "@/lib/utils";

interface StatCellProps {
  readonly label: string;
  readonly value: number;
  readonly className?: string;
}

function StatCell({ label, value, className }: StatCellProps) {
  return (
    <div className={cn("flex flex-col gap-2 py-5", className)}>
      <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </span>
      <span className="text-[28px] leading-none font-normal tracking-tight text-foreground tabular-nums sm:text-[32px]">
        {value.toLocaleString()}
      </span>
    </div>
  );
}

export interface HomeStatsStripProps {
  readonly stats: HomeStats;
}

export function HomeStatsStrip({ stats }: HomeStatsStripProps) {
  return (
    <section
      aria-label="Writing overview"
      className="grid grid-cols-1 border-y border-foreground/12 sm:grid-cols-3"
    >
      <StatCell
        label="Total words"
        value={stats.totalWords}
        className="border-b border-foreground/12 sm:border-e sm:border-b-0 sm:pe-6"
      />
      <StatCell
        label="Active projects"
        value={stats.activeProjects}
        className="border-b border-foreground/12 sm:border-e sm:border-b-0 sm:px-6"
      />
      <StatCell label="Recent chapters" value={stats.recentChapters} className="sm:ps-6" />
    </section>
  );
}
