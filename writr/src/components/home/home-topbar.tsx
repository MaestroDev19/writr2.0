import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightIcon, SearchIcon, Settings2Icon } from "lucide-react";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

import { SHARP_KBD, SHARP_MENU_CONTENT, SHARP_MENU_ITEM } from "@/components/shell/menu-styles";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { ShortcutKbd } from "@/components/ui/shortcut-kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { request } from "@/lib/http";
import { queryKeys } from "@/lib/query-client";
import { clearAuthSession, getStoredUserProfile } from "@/lib/store";
import { cn } from "@/lib/utils";

function resolveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return (parts[0] ?? "A").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

function HomeAccountDropdown() {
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
        // Proceed with local sign-out even when the server is unreachable.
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
            size="sm"
            aria-label={`Account menu, ${profile.name}`}
            className="relative h-8 gap-2 rounded-none border border-foreground/12 px-2.5 text-[12px] font-normal text-foreground shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
        }
      >
        <Avatar className="size-5 shrink-0 rounded-none bg-muted after:hidden">
          <AvatarImage src={profile.avatar} alt="" className="rounded-none" />
          <AvatarFallback className="rounded-none bg-foreground text-[10px] font-medium text-background">
            {resolveInitials(profile.name)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate sm:inline">Account</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={6}
        className={cn("w-56 p-1.5", SHARP_MENU_CONTENT)}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 px-2 py-1.5 font-normal">
            <span className="truncate text-[13px] font-medium text-foreground">{profile.name}</span>
            <span className="truncate text-[11px] text-muted-foreground">{profile.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="my-1.5" />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className={cn(SHARP_MENU_ITEM, "justify-between text-foreground")}
            onClick={handleOpenSettings}
          >
            <span>Workspace settings</span>
            <ArrowRightIcon
              className="ms-auto size-3.5 text-muted-foreground"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </DropdownMenuItem>
          <DropdownMenuItem
            className={cn(SHARP_MENU_ITEM, "justify-between text-foreground")}
            onClick={handleSignOut}
          >
            <span>Sign out</span>
            <ArrowRightIcon
              className="ms-auto size-3.5 text-muted-foreground"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface HomeTopbarProps {
  readonly onOpenSearch: () => void;
  readonly onOpenSettings: () => void;
}

export function HomeTopbar({ onOpenSearch, onOpenSettings }: HomeTopbarProps) {
  return (
    <header
      data-tauri-drag-region
      className="flex h-(--titlebar-height) shrink-0 items-center justify-between gap-4 border-b border-foreground/12 bg-canvas ps-[calc(var(--spacing)*6+var(--window-controls-inset-start))] pe-[calc(var(--spacing)*6+var(--window-controls-inset-end))] select-none"
    >
      <span className="text-[14px] leading-none font-medium tracking-tight text-foreground">
        writr
      </span>

      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onOpenSearch}
                className="relative h-8 gap-1.5 rounded-none px-2.5 text-[12px] font-normal text-muted-foreground shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              />
            }
          >
            <SearchIcon data-icon="inline-start" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Command Palette</span>
            <ShortcutKbd keys={["mod", "K"]} className={SHARP_KBD} />
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onOpenSettings}
                className="relative h-8 gap-1.5 rounded-none px-2.5 text-[12px] font-normal text-muted-foreground shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              />
            }
          >
            <Settings2Icon data-icon="inline-start" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Settings</span>
            <ShortcutKbd keys={["mod", ","]} className={SHARP_KBD} />
          </TooltipContent>
        </Tooltip>

        <ThemeToggle className="rounded-none hover:bg-foreground/[0.06]" />
        <HomeAccountDropdown />
      </div>
    </header>
  );
}
