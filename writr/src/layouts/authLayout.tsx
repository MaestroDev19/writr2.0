import { Feather } from "lucide-react";
import { Outlet } from "react-router-dom";

import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout() {
  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-between bg-background text-foreground transition-colors duration-200 select-none">
      {/* Desktop window / Auth Nav bar */}
      <header
        data-tauri-drag-region
        className="flex h-(--titlebar-height) w-full items-center justify-between border-b border-border bg-canvas ps-4 pe-[calc(var(--spacing)*4+var(--window-controls-inset-end))] text-xs text-muted-foreground"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-4 items-center justify-center rounded-xs bg-foreground text-[10px] font-bold text-background">
            W
          </span>
          <span className="text-xs font-medium tracking-tight text-foreground">Writr Desktop</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>

      {/* Central auth container */}
      <main className="my-auto flex w-full max-w-[420px] flex-col items-center px-4 py-8">
        {/* Brand header */}
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-lg border border-border bg-card shadow-xs">
            <Feather className="size-5 text-primary" aria-hidden="true" />
          </div>
          <span className="type-eyebrow text-muted-foreground">Writr · Local Workspace</span>
        </div>

        {/* Card surface */}
        <div className="w-full rounded-lg border border-border bg-card p-7 shadow-sm transition-colors duration-200">
          <Outlet />
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-muted-foreground">
        Local-first authoring. Your words stay on your device.
      </footer>
    </div>
  );
}
