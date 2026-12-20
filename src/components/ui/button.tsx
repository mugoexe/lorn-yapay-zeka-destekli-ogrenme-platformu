import * as React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-accent text-ink-on hover:bg-accent-hover shadow-glow font-semibold",
  secondary: "bg-card text-ink hover:bg-card-hover border border-line font-medium",
  ghost: "bg-transparent text-ink-muted hover:text-ink hover:bg-surface-elevated font-medium",
  danger: "bg-status-repeat/20 text-status-repeat hover:bg-status-repeat/30 border border-status-repeat/40 font-medium",
  success: "bg-status-easy text-ink-on hover:opacity-90 font-semibold",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3.5 py-1.5 text-xs rounded-full",
  md: "min-h-[44px] px-5 py-2.5 text-sm rounded-full",
  lg: "min-h-[48px] px-6 py-3 text-base rounded-full",
  icon: "min-h-[44px] min-w-[44px] p-2.5 rounded-full",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-colors disabled:pointer-events-none disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";

