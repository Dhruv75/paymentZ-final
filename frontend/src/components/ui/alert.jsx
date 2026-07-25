import { cva } from "class-variance-authority";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm animate-fade-in",
  {
    variants: {
      variant: {
        error: "border-destructive/25 bg-destructive/5 text-destructive",
        success: "border-success/25 bg-success/5 text-success",
        info: "border-primary/25 bg-accent text-accent-foreground",
      },
    },
    defaultVariants: { variant: "error" },
  }
);

const ICONS = { error: AlertCircle, success: CheckCircle2, info: Info };

export default function Alert({ variant = "error", children }) {
  if (!children) return null;
  const Icon = ICONS[variant];
  return (
    <div className={cn(alertVariants({ variant }))} role="alert">
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
