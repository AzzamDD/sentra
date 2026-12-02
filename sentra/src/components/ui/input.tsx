import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";

type InputVariant = "search" | "form" | "underline" | "outline";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  variant?: InputVariant;
  icon?: ReactNode;
}

const variantClasses: Record<InputVariant, string> = {
  search: "rounded-full pl-9 pr-4 py-2 bg-slate-100 border-none",
  form: "rounded-xl pl-12 pr-4 py-3 border border-slate-200",
  underline: "border-b border-slate-300 bg-transparent px-1 py-2 rounded-none",
  outline: "rounded-lg border border-slate-300 px-4 py-2.5",
};

export default function Input({
  variant = "form",
  icon,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="relative w-full">
      {icon && (
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          {icon}
        </span>
      )}
      <input
        className={`w-full text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-700/30
          ${variantClasses[variant]} ${className}`}
        {...props}
      />
    </div>
  );
}

interface SelectProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

export function Select({ options, value, onChange, disabled, className = "" }: SelectProps) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={`appearance-none w-full rounded-xl border border-slate-200 px-4 py-3
        text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-700/30
        disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {}

export function PasswordInput({ className = "", ...props }: PasswordInputProps) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative w-full">
      <input
        type={show ? "text" : "password"}
        className={`w-full rounded-xl border border-slate-200 px-4 py-2.5 pr-11 text-sm text-slate-700
          focus:outline-none focus:ring-2 focus:ring-blue-700/30 ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
      </button>
    </div>
  );
}