import type * as React from "react";

import { cn } from "@/lib/utils";

export interface SettingsSectionProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function SettingsSection({ title, children, className }: SettingsSectionProps) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      {title && (
        <h2 className="px-1 text-base font-semibold tracking-tight text-foreground">{title}</h2>
      )}
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        {children}
      </div>
    </section>
  );
}

export interface SettingsRowProps {
  label: string;
  description: string;
  htmlFor?: string;
  error?: string | null;
  children: React.ReactNode;
}

export function SettingsRow({ label, description, htmlFor, error, children }: SettingsRowProps) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
            {label}
          </label>
        ) : (
          <span className="text-sm font-medium text-foreground">{label}</span>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        {error && (
          <p role="alert" className="pt-1 text-xs font-medium text-destructive">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:justify-end">{children}</div>
    </div>
  );
}
