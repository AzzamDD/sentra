import { type ReactNode } from "react";

type CardVariant = "default" | "stat";

interface CardProps {
  variant?: CardVariant;
  accentColor?: string;
  padded?: boolean;
  children: ReactNode;
  className?: string;
}

export default function Card({
  variant = "default",
  accentColor = "border-blue-700",
  padded = true,
  children,
  className = "",
}: CardProps) {
  const base = "bg-white rounded-2xl border border-slate-200";
  const padding = padded ? "p-5" : "overflow-hidden";
  const hover = "hover:shadow-md transition-shadow";
  const statBorder = variant === "stat" ? `border-t-[3px] ${accentColor}` : "";

  return (
    <div className={`${base} ${padding} ${hover} ${statBorder} ${className}`}>
      {children}
    </div>
  );
}