import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"

export function ThemeToggle({ className }: { className?: string }) {
    const [isDark, setIsDark] = React.useState<boolean>(() => {
        if (typeof window === "undefined") return false
        const saved = localStorage.getItem("writr-theme")
        if (saved) return saved === "dark"
        return window.matchMedia("(prefers-color-scheme: dark)").matches
    })

    React.useEffect(() => {
        const root = document.documentElement
        if (isDark) {
            root.classList.add("dark")
            localStorage.setItem("writr-theme", "dark")
        } else {
            root.classList.remove("dark")
            localStorage.setItem("writr-theme", "light")
        }
    }, [isDark])

    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsDark((prev) => !prev)}
            className={`size-8 rounded-md p-0 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors ${className ?? ""}`}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
            {isDark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4 text-slate-700" />}
            <span className="sr-only">Toggle theme</span>
        </Button>
    )
}

