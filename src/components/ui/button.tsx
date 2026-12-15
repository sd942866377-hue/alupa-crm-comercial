import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "secondary" | "destructive" | "outline";
const VAR: Record<Variant, string> = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  outline: "border border-input bg-card hover:bg-muted",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }>(
  ({ className, variant = "default", ...props }, ref) => (
    <button ref={ref}
      className={cn("inline-flex items-center justify-center gap-2 rounded-lg px-4 font-medium transition-colors disabled:opacity-50 [&_svg]:shrink-0", VAR[variant], className)}
      {...props} />
  ),
);
Button.displayName = "Button";
