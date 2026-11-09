import { Outlet, Link, useLocation } from "react-router-dom"
import { Feather } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"

export default function AuthLayout() {
    const location = useLocation()

    return (
        <div className="relative flex min-h-screen w-full flex-col items-center justify-between bg-[#f6f5f4] text-foreground transition-colors duration-200 dark:bg-[#191919] select-none">
            {/* Desktop window / Auth Nav bar */}
            <header
                data-tauri-drag-region
                className="flex h-10 w-full items-center justify-between border-b border-border/50 bg-white/60 px-4 text-xs text-muted-foreground backdrop-blur-sm dark:bg-[#202020]/60 dark:border-white/5"
            >
                <div className="flex items-center gap-2">
                    <span className="flex size-4 items-center justify-center rounded-xs bg-foreground text-[10px] font-bold text-background">
                        W
                    </span>
                    <span className="font-mono text-[11px] font-medium tracking-tight text-foreground/90">
                        Writr Desktop
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <ThemeToggle />
                </div>
            </header>

            {/* Central Notion-style auth container */}
            <div className="my-auto flex w-full max-w-[420px] flex-col items-center px-4 py-8">
                {/* Brand header */}
                <div className="mb-6 flex flex-col items-center gap-2 text-center">
                    <div className="flex size-11 items-center justify-center rounded-lg border border-border/60 bg-white shadow-xs dark:bg-[#222222] dark:border-white/10">
                        <Feather className="size-5 text-primary" />
                    </div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                        Writr · Local Workspace
                    </span>
                </div>

                {/* Card surface */}
                <div className="w-full rounded-xl border border-border/70 bg-white p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03),0_4px_12px_rgba(0,0,0,0.02)] transition-colors duration-200 dark:bg-[#202020] dark:border-white/10">
                    <Outlet />
                </div>

                {/* Sub-nav quick switcher */}
                <div className="mt-5 flex items-center justify-center gap-3 text-xs text-muted-foreground">
                    <Link
                        to="/login"
                        className={`transition-colors hover:text-foreground ${
                            location.pathname.includes("login") ? "font-medium text-foreground underline underline-offset-4" : ""
                        }`}
                    >
                        Log in
                    </Link>
                    <span>·</span>
                    <Link
                        to="/signup"
                        className={`transition-colors hover:text-foreground ${
                            location.pathname.includes("signup") ? "font-medium text-foreground underline underline-offset-4" : ""
                        }`}
                    >
                        Sign up
                    </Link>
                    <span>·</span>
                    <Link
                        to="/forgot-password"
                        className={`transition-colors hover:text-foreground ${
                            location.pathname.includes("forgot") ? "font-medium text-foreground underline underline-offset-4" : ""
                        }`}
                    >
                        Reset password
                    </Link>
                </div>
            </div>

            {/* Footer */}
            <footer className="py-4 text-center text-[11px] text-muted-foreground">
                Local-first authoring. Your words stay on your device.
            </footer>
        </div>
    )
}
