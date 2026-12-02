import { type ButtonHTMLAttributes, type ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "dark" | "danger" | "icon";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-blue-700 hover:bg-blue-800 active:bg-blue-900 text-white",
  secondary: "bg-slate-100 hover:bg-slate-200 text-slate-500",
  dark: "bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white",
  danger: "bg-rose-50 hover:bg-rose-100 text-rose-600",
  icon: "bg-slate-100 hover:bg-slate-200 text-slate-700 w-9 h-9 justify-center",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "text-xs px-3.5 py-1.5 gap-1",
  md: "text-sm px-5 py-2.5 gap-2",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {

  const sizing = variant === "icon" ? "" : sizeClasses[size];

  return (
    <button
      className={`inline-flex items-center rounded-full font-medium transition shrink-0
        disabled:opacity-60 disabled:cursor-not-allowed
        ${variantClasses[variant]} ${sizing} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}