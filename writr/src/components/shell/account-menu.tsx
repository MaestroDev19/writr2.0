import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightIcon, EllipsisVerticalIcon } from "lucide-react";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import * as v from "valibot";

import {
  SHARP_MENU_CONTENT,
  SHARP_MENU_ITEM,
  SIDEBAR_FOCUS_RING,
} from "@/components/shell/menu-styles";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { request } from "@/lib/http";
import { queryKeys } from "@/lib/query-client";
import { clearAuthSession, getStoredUserProfile } from "@/lib/store";
import { setThemePreference, ThemePreferenceSchema, useThemePreference } from "@/lib/theme-store";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return (parts[0] ?? "A").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

export interface WorkspaceAccountMenuProps {
  onAction?: () => void;
}

export function WorkspaceAccountMenu({ onAction }: WorkspaceAccountMenuProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { preference } = useThemePreference();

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

  const handleThemeChange = useCallback((nextValue: unknown) => {
    const parsed = v.safeParse(ThemePreferenceSchema, nextValue);
    if (parsed.success) {
      setThemePreference(parsed.output);
    }
  }, []);

  const handleSignOut = useCallback(() => {
    onAction?.();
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
  }, [navigate, onAction, queryClient]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label={`Account menu, ${profile.name}`}
            className={cn(
              "h-12 w-full justify-between gap-3 rounded-none px-2 text-left text-[13px] font-normal text-sidebar-foreground hover:bg-foreground/[0.07] dark:hover:bg-foreground/[0.07] active:bg-foreground/[0.12] aria-expanded:bg-foreground/[0.1]",
              SIDEBAR_FOCUS_RING,
            )}
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar className="size-8 shrink-0 rounded-none bg-muted after:hidden">
            <AvatarImage src={profile.avatar} alt="" className="rounded-none" />
            <AvatarFallback className="rounded-none bg-muted text-xs font-medium text-foreground">
              {getInitials(profile.name)}
            </AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-[13px] leading-none font-medium text-sidebar-foreground">
              {profile.name}
            </span>
            <span className="truncate text-[11px] leading-none text-muted-foreground">
              {profile.email}
            </span>
          </span>
        </span>
        <EllipsisVerticalIcon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        side="top"
        sideOffset={6}
        className={cn("w-60 p-1.5", SHARP_MENU_CONTENT)}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 px-2 py-1.5 font-normal">
            <span className="truncate text-[13px] font-medium text-foreground">{profile.name}</span>
            <span className="truncate text-[11px] text-muted-foreground">{profile.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="my-1.5" />

        <DropdownMenuGroup>
          <DropdownMenuRadioGroup value={preference} onValueChange={handleThemeChange}>
            {(
              [
                { value: "system", label: "Follow System", hint: "Auto" },
                { value: "light", label: "Light", hint: null },
                { value: "dark", label: "Dark", hint: null },
              ] as const
            ).map((option) => {
              const isSelected = preference === option.value;
              return (
                <DropdownMenuRadioItem
                  key={option.value}
                  value={option.value}
                  className={cn(
                    SHARP_MENU_ITEM,
                    "pe-2 [&>[data-slot=dropdown-menu-radio-item-indicator]]:hidden",
                    isSelected
                      ? "bg-foreground/[0.06] font-medium text-foreground"
                      : "font-normal text-muted-foreground",
                  )}
                >
                  {isSelected && (
                    <span className="shrink-0 text-[10px] leading-none" aria-hidden="true">
                      ▸
                    </span>
                  )}
                  <span>{option.label}</span>
                  {option.hint && (
                    <span className="ms-auto shrink-0 text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase">
                      {option.hint}
                    </span>
                  )}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="my-1.5" />

        <DropdownMenuGroup>
          <DropdownMenuItem
            className={cn(
              SHARP_MENU_ITEM,
              "justify-between text-foreground focus:bg-destructive/10 focus:text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive",
            )}
            onClick={handleSignOut}
          >
            <span>Sign Out</span>
            <ArrowRightIcon className="ms-auto size-3.5" strokeWidth={1.6} aria-hidden="true" />
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
