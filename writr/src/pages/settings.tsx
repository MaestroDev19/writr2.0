import { useQuery } from "@tanstack/react-query";
import { Settings2Icon, UserIcon } from "lucide-react";

import { queryKeys } from "@/lib/query-client";
import { getStoredSetupConfig, getStoredUserProfile } from "@/lib/store";

export default function SettingsPage() {
  const { data: user } = useQuery({
    queryKey: queryKeys.auth.user(),
    queryFn: getStoredUserProfile,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const { data: setupConfig } = useQuery({
    queryKey: queryKeys.settings.chat(),
    queryFn: getStoredSetupConfig,
    staleTime: 1000 * 60 * 5,
  });

  return (
    <section
      aria-label="Settings"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-canvas-soft text-muted-foreground">
          <Settings2Icon className="size-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-0.5">
          <h1 className="type-title text-foreground">Settings</h1>
          <p className="text-xs text-muted-foreground">
            Account profile, local AI engine, context tier, and offline backup preferences.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-canvas-soft p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <UserIcon className="size-3.5" aria-hidden="true" />
          <span>Account</span>
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">{user?.name ?? "Local Author"}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {user?.email ?? "local@writr.app"}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Profile and settings sync with your online account; books stay local on this device.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1 rounded-lg border border-border bg-canvas-soft p-4">
        <p className="text-xs font-medium text-muted-foreground">Active AI configuration</p>
        <p className="font-mono text-sm text-foreground">
          {setupConfig
            ? `${setupConfig.chat_mode.toUpperCase()} · ${setupConfig.chat_model}`
            : "Not configured"}
        </p>
      </div>
    </section>
  );
}
