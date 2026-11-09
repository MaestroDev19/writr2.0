import * as React from "react"
import { useNavigate } from "react-router-dom"
import {
    Feather,
    FileText,
    Plus,
    Search,
    LogOut,
    FolderGit2,
    Check,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { clearAuthSession } from "@/lib/store"
import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/lib/query-client"
import { nativeFetch } from "@/lib/http"

interface DocumentItem {
    id: string
    title: string
    updatedAt: string
    wordCount: number
}

const SAMPLE_DOCS: DocumentItem[] = [
    {
        id: "doc-1",
        title: "Chapter 1: The Hollow Clock",
        updatedAt: "Just now",
        wordCount: 1420,
    },
    {
        id: "doc-2",
        title: "World Bible & Faction Notes",
        updatedAt: "Yesterday",
        wordCount: 840,
    },
]

export default function WorkspacePage() {
    const navigate = useNavigate()
    const [selectedDocId, setSelectedDocId] = React.useState<string>("doc-1")
    const [content, setContent] = React.useState<string>(
        `The clock in the central square had never struck thirteen before, yet as the fog rolled in from the estuary, the bronze hammer swung past midnight with a resonant, metallic shudder.\n\nEvelyn paused on the damp cobblestones, notebook tucked beneath her wool coat. The gears behind the clock's stained-glass face were supposed to be unmovable—seized by decades of salt corrosion. And yet, the vibration pulsed through the soles of her boots.`
    )
    const [title, setTitle] = React.useState<string>("Chapter 1: The Hollow Clock")

    // Live Ollama local health probe
    const { data: isOllamaUp } = useQuery({
        queryKey: queryKeys.ollama.status(),
        queryFn: async () => {
            try {
                const res = await nativeFetch("http://127.0.0.1:11434/api/tags", { method: "GET" })
                return res.ok
            } catch {
                return false
            }
        },
        refetchInterval: 10_000,
    })

    const handleLogout = async () => {
        await clearAuthSession()
        navigate("/login", { replace: true })
    }

    const wordCount = content.trim().split(/\s+/).filter(Boolean).length

    return (
        <div className="flex h-screen w-full flex-col bg-background text-foreground antialiased select-none">
            {/* Top Desktop Bar / Title bar */}
            <header
                data-tauri-drag-region
                className="flex h-11 w-full items-center justify-between border-b border-border/60 bg-white/70 px-4 backdrop-blur-md dark:bg-[#1a1a1a]/80 dark:border-white/5"
            >
                <div className="flex items-center gap-2.5">
                    <div className="flex size-6 items-center justify-center rounded-md bg-foreground text-[11px] font-bold text-background shadow-xs">
                        W
                    </div>
                    <span className="font-heading text-xs font-semibold tracking-tight text-foreground/90">
                        Writr
                    </span>
                    <span className="text-muted-foreground/40">/</span>
                    <span className="text-xs text-muted-foreground font-mono">{title}</span>
                </div>

                <div className="flex items-center gap-3">
                    {/* Local AI Status Pill */}
                    <div className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 px-2.5 py-0.5 text-[11px] text-muted-foreground dark:border-white/10">
                        <span
                            className={`size-1.5 rounded-full ${
                                isOllamaUp ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                            }`}
                        />
                        <span className="font-mono text-[10px]">
                            {isOllamaUp ? "Local AI Ready" : "Local AI Standby"}
                        </span>
                    </div>

                    <div className="h-3.5 w-px bg-border/60 dark:bg-white/10" />

                    <ThemeToggle />

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleLogout}
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                        title="Sign out"
                    >
                        <LogOut className="size-3.5" />
                    </Button>
                </div>
            </header>

            {/* Main Studio layout: Sidebar + Editor */}
            <div className="flex flex-1 overflow-hidden">
                {/* Left Notion Sidebar */}
                <aside className="flex w-64 flex-col border-r border-border/60 bg-[#fbfbfa] dark:bg-[#191919] dark:border-white/5">
                    {/* Workspace quick actions */}
                    <div className="flex items-center justify-between p-3 border-b border-border/40 dark:border-white/5">
                        <div className="flex items-center gap-2">
                            <Feather className="size-4 text-primary" />
                            <span className="text-xs font-medium text-foreground">My Manuscripts</span>
                        </div>
                        <Button variant="ghost" size="icon-sm" className="size-6 text-muted-foreground hover:text-foreground">
                            <Plus className="size-3.5" />
                        </Button>
                    </div>

                    {/* Search & nav list */}
                    <div className="p-2">
                        <div className="flex items-center gap-2 rounded-md border border-border/60 bg-background px-2.5 py-1 text-xs text-muted-foreground dark:border-white/5">
                            <Search className="size-3.5" />
                            <input
                                placeholder="Jump to chapter..."
                                className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground/60 outline-none"
                            />
                        </div>
                    </div>

                    {/* Document Tree */}
                    <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
                        <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/70">
                            Chapters & Notes
                        </div>
                        {SAMPLE_DOCS.map((doc) => {
                            const isSelected = doc.id === selectedDocId
                            return (
                                <button
                                    key={doc.id}
                                    onClick={() => {
                                        setSelectedDocId(doc.id)
                                        setTitle(doc.title)
                                    }}
                                    className={`group flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                                        isSelected
                                            ? "bg-accent font-medium text-foreground dark:bg-white/10"
                                            : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                                    }`}
                                >
                                    <div className="flex items-center gap-2 truncate">
                                        <FileText className="size-3.5 shrink-0 opacity-70" />
                                        <span className="truncate">{doc.title}</span>
                                    </div>
                                    <span className="text-[10px] font-mono text-muted-foreground/60 group-hover:inline hidden">
                                        {doc.wordCount}w
                                    </span>
                                </button>
                            )
                        })}
                    </div>

                    {/* Bottom Status footer */}
                    <div className="flex items-center justify-between border-t border-border/50 p-3 text-[11px] text-muted-foreground dark:border-white/5">
                        <div className="flex items-center gap-1.5">
                            <FolderGit2 className="size-3.5" />
                            <span>Local Vault</span>
                        </div>
                        <span className="font-mono text-[10px]">SQLite OK</span>
                    </div>
                </aside>

                {/* Central Notion-Style Editor Canvas */}
                <main className="flex flex-1 flex-col overflow-y-auto bg-background px-12 py-10">
                    <div className="mx-auto w-full max-w-[760px] flex flex-col gap-6">
                        {/* Document Title Header */}
                        <div className="flex flex-col gap-3">
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Untitled"
                                className="w-full bg-transparent font-heading text-3xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground/30 outline-none"
                            />
                            <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono">
                                <span>{wordCount} words</span>
                                <span>·</span>
                                <span>Reading time: {Math.max(1, Math.round(wordCount / 200))} min</span>
                                <span>·</span>
                                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <Check className="size-3" /> Saved locally
                                </span>
                            </div>
                        </div>

                        {/* Divider */}
                        <div className="h-px w-full bg-border/40 dark:bg-white/5" />

                        {/* Editor Textarea */}
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="Type '/' for AI commands, or start writing your story..."
                            rows={18}
                            className="w-full resize-none bg-transparent font-serif text-base leading-relaxed text-foreground placeholder:text-muted-foreground/30 outline-none selection:bg-primary/20"
                        />
                    </div>
                </main>
            </div>
        </div>
    )
}
