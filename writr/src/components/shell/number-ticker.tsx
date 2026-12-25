import { cn } from "@/lib/utils";

const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

export interface NumberTickerProps {
  value: number;
  className?: string;
}

export function NumberTicker({ value, className }: NumberTickerProps) {
  return <span className={cn("tabular-nums", className)}>{NUMBER_FORMAT.format(value)}</span>;
}
