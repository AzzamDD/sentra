import { type ReactNode } from "react";

type BadgeColor = "emerald" | "blue" | "rose" | "amber" | "slate";
type BadgeVariant = "default" | "rank";

interface BadgeProps {
  color?: BadgeColor;
  variant?: BadgeVariant;
  children: ReactNode;
}

const colorClasses: Record<BadgeColor, string> = {
  emerald: "bg-emerald-50 text-emerald-600",
  blue: "bg-blue-50 text-blue-600",
  rose: "bg-rose-50 text-rose-600",
  amber: "bg-amber-50 text-amber-600",
  slate: "bg-slate-100 text-slate-500",
};

export default function Badge({
  color = "blue",
  variant = "default",
  children,
}: BadgeProps) {
  if (variant === "rank") {
    return (
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full
          text-xs font-semibold shrink-0 ${colorClasses[color]}`}
      >
        {children}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5
        text-xs font-semibold ${colorClasses[color]}`}
    >
      {children}
    </span>
  );
}