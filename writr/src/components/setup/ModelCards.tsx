import type { LLMProvider, LocalModelTier, ProviderInfo } from "@/types";

interface LocalTierCardProps {
  tier: LocalModelTier;
  isSelected: boolean;
  disabled: boolean;
  onSelect: (name: string) => void;
}

export function LocalTierCard({ tier, isSelected, disabled, onSelect }: LocalTierCardProps) {
  const handleClick = () => {
    if (!disabled) onSelect(tier.name);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`flex items-start justify-between rounded-lg border p-3.5 text-left transition-all ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      } ${
        isSelected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-border/70 hover:border-border hover:bg-muted/30 dark:border-white/10"
      }`}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-foreground">{tier.name}</span>
          {tier.recommended && (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.2 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              Recommended
            </span>
          )}
          <span className="rounded-xs bg-muted px-1.5 py-0.2 text-[10px] text-muted-foreground">
            {tier.size}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-snug">{tier.desc}</p>
      </div>

      <div className="flex items-center pt-0.5">
        <input
          type="radio"
          name="localModel"
          checked={isSelected}
          readOnly
          disabled={disabled}
          className="size-4 text-primary disabled:opacity-50 pointer-events-none"
        />
      </div>
    </button>
  );
}

interface ProviderCardProps {
  provider: ProviderInfo;
  isSelected: boolean;
  onSelect: (id: LLMProvider) => void;
}

export function ProviderCard({ provider, isSelected, onSelect }: ProviderCardProps) {
  const handleClick = () => onSelect(provider.id);

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all ${
        isSelected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-border/70 hover:border-border hover:bg-muted/30 dark:border-white/10"
      }`}
    >
      <span className="text-xs font-semibold text-foreground">{provider.name}</span>
      <span
        className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-medium ${provider.badgeColor}`}
      >
        {provider.tag}
      </span>
    </button>
  );
}
