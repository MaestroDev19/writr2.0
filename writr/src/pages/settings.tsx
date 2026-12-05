import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpenIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { AiEngineSection } from "@/components/settings/ai-engine-section";
import { SettingsRow, SettingsSection } from "@/components/settings/settings-primitives";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/lib/query-client";
import { getAiSettings, getExportPath, saveAiSettings, saveExportPath } from "@/lib/settings";
import { clearAuthSession, getStoredUserProfile, isTauri } from "@/lib/store";
import type { AiSettings } from "@/types/agent";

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

  const aiQuery = useQuery({
    queryKey: queryKeys.settings.ai(),
    queryFn: getAiSettings,
    staleTime: 1000 * 60 * 5,
  });

  const exportPathQuery = useQuery({
    queryKey: queryKeys.settings.exportPath(),
    queryFn: getExportPath,
    staleTime: 1000 * 60 * 5,
  });

  const aiMutation = useMutation({
    mutationFn: saveAiSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData<AiSettings>(queryKeys.settings.ai(), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.chat() });
      toast.success("Assistant settings saved.");
    },
    onError: () => {
      toast.error("Could not save settings.");
    },
  });

  const exportPathMutation = useMutation({
    mutationFn: saveExportPath,
    onSuccess: (saved) => {
      queryClient.setQueryData<string>(queryKeys.settings.exportPath(), saved);
      toast.success(saved ? "Export folder saved." : "Export folder cleared.");
    },
    onError: () => {
      toast.error("Could not save export folder.");
    },
  });

  const handleSaveAi = useCallback(
    (next: AiSettings) => {
      aiMutation.mutate(next);
    },
    [aiMutation],
  );

  const handleSaveExportPath = useCallback(
    (nextPath: string) => {
      exportPathMutation.mutate(nextPath);
    },
    [exportPathMutation],
  );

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

  const isLocalOnlyUser = !user || user.email === "local@writr.app";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-canvas-soft">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-5 py-6 sm:px-8 sm:py-9">
        {aiQuery.data ? (
          <AiEngineSection
            key={aiQuery.dataUpdatedAt}
            settings={aiQuery.data}
            isSaving={aiMutation.isPending}
            onSave={handleSaveAi}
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

          {exportPathQuery.isPending ? (
            <div className="p-5">
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <ExportPathRow
              savedPath={exportPathQuery.data ?? ""}
              isSaving={exportPathMutation.isPending}
              onSave={handleSaveExportPath}
            />
          )}
        </SettingsSection>
      </div>
    </div>
  );
}
