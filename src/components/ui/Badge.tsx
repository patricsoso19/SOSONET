import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: ReactNode;
  variant?: "neutral" | "accent" | "outline";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        variant === "neutral" && "bg-surface-elevated text-text-muted border border-border",
        variant === "accent" && "bg-accent/15 text-accent border border-accent/30",
        variant === "outline" && "border border-border text-text",
        className,
      )}
    >
      {children}
    </span>
  );
}
