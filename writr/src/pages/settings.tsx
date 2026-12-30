import { useQuery, useQueryClient } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpenIcon } from "lucide-react";
import type * as React from "react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { AiEngineSection } from "@/components/settings/ai-engine-section";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { SettingsRow, SettingsSection } from "@/components/settings/settings-primitives";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/contexts/settings-context";
import { queryKeys } from "@/lib/query-client";
import { clearAuthSession, getStoredUserProfile, isTauri } from "@/lib/store";
import { getScrollTop, recordScrollTop } from "@/lib/view-state-store";

const SETTINGS_SCROLL_KEY = "/workspace/settings";

interface ExportPathRowProps {
  savedPath: string;
  isSaving: boolean;
  onSave: (nextPath: string) => void;
}

function ExportPathRow({ savedPath, isSaving, onSave }: ExportPathRowProps) {
  const [picking, setPicking] = useState(false);

  const handleChooseFolder = useCallback(async () => {
    if (!isTauri) {
      toast.info("Folder picker is available in the desktop app.");
      return;
    }
    setPicking(true);
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose export folder",
        defaultPath: savedPath || undefined,
      });
      if (typeof selected === "string" && selected.trim().length > 0) {
        onSave(selected);
      }
    } catch {
      toast.error("Could not open folder picker.");
    } finally {
      setPicking(false);
    }
  }, [onSave, savedPath]);

  const handleChooseClick = useCallback(() => {
    void handleChooseFolder();
  }, [handleChooseFolder]);

  const handleClearClick = useCallback(() => {
    onSave("");
  }, [onSave]);

  return (
    <SettingsRow
      label="Export folder"
      description="Folder on your computer where exported books are saved."
    >
      <div className="flex flex-wrap items-center gap-2">
        <div
          title={savedPath || undefined}
          className="flex h-9 max-w-60 items-center rounded-md border border-border bg-canvas-soft px-3 text-xs"
        >
          <span
            className={
              savedPath ? "truncate font-mono text-foreground" : "truncate text-muted-foreground"
            }
          >
            {savedPath || "No folder selected"}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={picking || isSaving}
          onClick={handleChooseClick}
        >
          <FolderOpenIcon data-icon="inline-start" aria-hidden="true" />
          {picking ? "Choosing..." : "Choose folder"}
        </Button>
        {savedPath && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={picking || isSaving}
            onClick={handleClearClick}
            className="text-muted-foreground hover:text-destructive"
          >
            Clear
          </Button>
        )}
      </div>
    </SettingsRow>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: queryKeys.auth.user(),
    queryFn: getStoredUserProfile,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const {
    aiSettings,
    isAiLoaded,
    aiDataUpdatedAt,
    exportPath,
    isExportPathLoading,
    isSavingAi,
    isSavingExportPath,
    saveAi,
    saveExport,
  } = useSettings();

  const handleSignOut = useCallback(async () => {
    await clearAuthSession();
    queryClient.clear();
    toast.info("Signed out. Your books are still on this device.");
    void navigate("/login");
  }, [navigate, queryClient]);

  const handleSignInClick = useCallback(() => {
    void navigate("/login");
  }, [navigate]);

  const handleSignOutClick = useCallback(() => {
    void handleSignOut();
  }, [handleSignOut]);

  const restoreScrollRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const saved = getScrollTop(SETTINGS_SCROLL_KEY);
    if (saved > 0) {
      el.scrollTop = saved;
    }
  }, []);

  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    recordScrollTop(SETTINGS_SCROLL_KEY, event.currentTarget.scrollTop);
  }, []);

  const isLocalOnlyUser = !user || user.email === "local@writr.app";

  return (
    <div
      ref={restoreScrollRef}
      data-scroll-view="settings"
      data-scroll-key={SETTINGS_SCROLL_KEY}
      onScroll={handleScroll}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-canvas-soft"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-5 py-6 sm:px-8 sm:py-9">
        <header className="flex flex-col gap-1 px-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage appearance, writing assistant, and local workspace preferences.
          </p>
        </header>

        <AppearanceSection />

        {isAiLoaded ? (
          <AiEngineSection
            settings={aiSettings}
            dataVersion={aiDataUpdatedAt}
            isSaving={isSavingAi}
            onSave={saveAi}
          />
        ) : (
          <SettingsSection title="Writing assistant">
            <div className="flex flex-col gap-3 p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          </SettingsSection>
        )}

        <SettingsSection title="Account">
          <SettingsRow
            label="Your account"
            description={
              isLocalOnlyUser
                ? "Not signed in. Sign in to keep your profile and preferences in sync."
                : `${user.name} (${user.email}). Your books always stay private on this device.`
            }
          >
            {isLocalOnlyUser ? (
              <Button type="button" variant="outline" size="sm" onClick={handleSignInClick}>
                Sign in
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={handleSignOutClick}>
                Sign out
              </Button>
            )}
          </SettingsRow>

          {isExportPathLoading ? (
            <div className="p-5">
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <ExportPathRow
              savedPath={exportPath}
              isSaving={isSavingExportPath}
              onSave={saveExport}
            />
          )}
        </SettingsSection>
      </div>
    </div>
  );
}
