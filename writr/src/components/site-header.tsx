import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDownIcon,
  CpuIcon,
  KeyRoundIcon,
  LogOutIcon,
  PanelLeftIcon,
  Settings2Icon,
} from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import * as v from "valibot";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { findCloudModelOption } from "@/constants/models";
import { useSettings } from "@/contexts/settings-context";
import { request } from "@/lib/http";
import { DESKTOP_PILL_SPRING, INSTANT_TRANSITION, TACTILE_TAP } from "@/lib/motion";
import { formatLocalModelLabel } from "@/lib/ollama";
import { queryKeys } from "@/lib/query-client";
import { clearAuthSession, getStoredUserProfile } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { AiEngineConfig } from "@/types/agent";

const HeaderTabSchema = v.picklist(["write", "research", "library", "plan"]);
type HeaderTab = v.InferOutput<typeof HeaderTabSchema>;

const WORKSPACE_TABS: readonly { value: HeaderTab; label: string }[] = [
  { value: "write", label: "Write" },
  { value: "research", label: "Research" },
  { value: "plan", label: "Plan" },
  { value: "library", label: "Library" },
];

function getActiveTabFromPath(pathname: string): HeaderTab | "" {
  if (!pathname.startsWith("/workspace/")) return "";
  const parsed = v.safeParse(HeaderTabSchema, pathname.split("/")[2]);
  return parsed.success ? parsed.output : "";
}

function formatActiveModel(config: AiEngineConfig): {
  modeLabel: string;
  modelLabel: string;
  isLocal: boolean;
} {
  if (config.activeMode === "cloud") {
    const option = config.cloud.model
      ? findCloudModelOption(config.cloud.provider, config.cloud.model)
      : undefined;
    return {
      modeLabel: "Cloud",
      modelLabel: option?.label ?? (config.cloud.model || "No cloud model"),
      isLocal: false,
    };
  }
  return {
    modeLabel: "Local",
    modelLabel: config.local.model ? formatLocalModelLabel(config.local.model) : "No local model",
    isLocal: true,
  };
}

function isLocalModelInstalled(modelName: string, installedModels: readonly string[]): boolean {
  const target = modelName.trim().toLowerCase();
  if (!target) return false;
  return installedModels.some((name) => name === target || name.startsWith(`${target}:`));
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

interface SiteHeaderProps {
  draftsOpen: boolean;
  onToggleDrafts: () => void;
}

function AccountMenu() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: queryKeys.auth.user(),
    queryFn: getStoredUserProfile,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

  const profile = user ?? {
    name: "Local Author",
    email: "local@writr.app",
    avatar: "",
  };

  const handleOpenSettings = useCallback(() => {
    void navigate("/workspace/settings");
  }, [navigate]);

  const handleSignOut = useCallback(() => {
    void (async () => {
      try {
        await request("/api/auth/logout", { method: "POST" });
      } catch {
        // proceed with local sign-out even if backend is unreachable
      } finally {
        await clearAuthSession();
        queryClient.clear();
        void navigate("/login", { replace: true });
      }
    })();
  }, [navigate, queryClient]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label="Account and settings menu"
            className="h-8 gap-1.5 rounded-full border border-border bg-canvas-soft px-2 pr-2.5 text-xs font-medium text-foreground hover:bg-accent"
          />
        }
      >
        <Avatar className="size-5 rounded-full">
          <AvatarImage src={profile.avatar} alt={profile.name} />
          <AvatarFallback className="rounded-full bg-secondary text-[10px] font-medium text-foreground">
            {getInitials(profile.name)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-24 truncate sm:inline">{profile.name}</span>
        <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={6} className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2 font-normal">
            <span className="truncate text-xs font-semibold text-foreground">{profile.name}</span>
            <span className="truncate text-[11px] text-muted-foreground">{profile.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuItem onClick={handleOpenSettings}>
            <Settings2Icon aria-hidden="true" />
            <span>Settings</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
          <LogOutIcon aria-hidden="true" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader({ draftsOpen, onToggleDrafts }: SiteHeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const activeTab = getActiveTabFromPath(pathname);
  const pillTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING;
  const tapAnimation = reduceMotion ? undefined : TACTILE_TAP;

  const handleTabChange = useCallback(
    (nextValue: unknown) => {
      const parsed = v.safeParse(HeaderTabSchema, nextValue);
      if (parsed.success) {
        void navigate(`/workspace/${parsed.output}`);
      }
    },
    [navigate],
  );

  const { aiSettings, isAiLoaded, isOllamaUp, ollamaStatus } = useSettings();
  const { modeLabel, modelLabel, isLocal } = formatActiveModel(aiSettings);
  const localReady =
    isOllamaUp && isLocalModelInstalled(aiSettings.local.model, ollamaStatus?.models ?? []);
  const cloudReady =
    isAiLoaded && aiSettings.cloud.hasApiKey && aiSettings.cloud.model.trim().length > 0;
  const isReady = isLocal ? localReady : cloudReady;

  return (
    <header className="flex h-(--header-height) shrink-0 items-center border-b border-border bg-canvas px-3 sm:px-4 lg:px-6">
      <div className="flex w-full min-w-0 items-center justify-between gap-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 items-center">
          <div className="flex shrink-0 items-center gap-1 lg:gap-2">
            <motion.div whileTap={tapAnimation}>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={draftsOpen ? "Collapse drafts sidebar" : "Expand drafts sidebar"}
                aria-expanded={draftsOpen}
                aria-controls="drafts-sidebar"
                onClick={onToggleDrafts}
                className={cn(
                  "-ms-1 transition-colors",
                  draftsOpen ? "bg-accent/70 text-foreground" : "text-muted-foreground",
                )}
              >
                <PanelLeftIcon className="size-4" aria-hidden="true" />
              </Button>
            </motion.div>
            <Separator
              orientation="vertical"
              className="mx-1 hidden h-4 data-vertical:self-auto sm:mx-1.5 sm:block"
            />
            <span className="hidden text-sm font-medium tracking-tight text-foreground select-none sm:inline">
              Writr
            </span>
          </div>
          <div data-tauri-drag-region className="hidden h-8 flex-1 lg:block" />
        </div>

        <nav aria-label="Workspace views" className="min-w-0 shrink-0 lg:justify-self-center">
          <LayoutGroup id="workspace-header-tabs">
            <Tabs value={activeTab} onValueChange={handleTabChange}>
              <TabsList className="h-8 rounded-full bg-muted p-0.5">
                {WORKSPACE_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="relative h-7 rounded-full border-0 bg-transparent px-2.5 text-xs font-medium shadow-none data-active:bg-transparent data-active:text-foreground data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent sm:px-3"
                  >
                    {activeTab === tab.value && (
                      <motion.span
                        layoutId="workspace-nav-pill"
                        transition={pillTransition}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-card shadow-xs dark:border dark:border-input dark:bg-input/30"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </LayoutGroup>
        </nav>

        <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
          <div data-tauri-drag-region className="hidden h-8 flex-1 lg:block" />
          <div className="hidden items-center gap-2 rounded-full border border-border bg-canvas-soft px-2.5 py-1 text-xs xl:flex">
            <span
              className={
                isReady
                  ? "size-1.5 rounded-full bg-sticker-green"
                  : "size-1.5 rounded-full bg-sticker-orange"
              }
              aria-hidden="true"
            />
            <Badge variant="secondary" className="gap-1 px-1.5 py-0 text-[11px]">
              {isLocal ? <CpuIcon /> : <KeyRoundIcon />}
              {modeLabel}
            </Badge>
            <span className="max-w-36 truncate font-mono text-[11px] text-muted-foreground">
              {modelLabel}
            </span>
          </div>

          <ThemeToggle />

          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
