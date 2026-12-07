import { Badge } from "@/components/ui/badge";
import { compactQuoteStatusLabel } from "@/lib/procurement/labels";
import type { QuoteStatus } from "@/lib/procurement/schemas";

export function quoteStatusBadgeClass(status: QuoteStatus): string {
  switch (status) {
    case "COMPARABLE_BEST":
      return "border-success/40 bg-success/10 text-success";
    case "COMPARABLE_INCOMPLETE":
      return "border-warning/30 bg-warning/5 text-warning-foreground";
    case "BELOW_MIN_POWER":
    case "NOT_COMPARABLE_POWER_UNIT":
    case "NOT_COMPARABLE_POWER_REGIME":
    case "NOT_COMPARABLE_MISSING_POWER":
    case "NOT_COMPARABLE_MISSING_PRICE":
      return "border-warning/50 bg-warning/10 text-warning-foreground";
    case "DUPLICATE":
      return "border-destructive/40 bg-destructive/10 text-destructive";
    case "COMPARABLE_ALTERNATIVE":
      return "border-border bg-muted text-muted-foreground";
    default:
      return "border-border text-muted-foreground";
  }
}

interface QuoteStatusBadgeProps {
  status: QuoteStatus;
  className?: string;
}

export function QuoteStatusBadge({
  status,
  className,
}: QuoteStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={`h-6 overflow-visible py-0 leading-none whitespace-nowrap px-2 font-mono text-[11px] ${quoteStatusBadgeClass(
        status,
      )}${className ? ` ${className}` : ""}`}
    >
      {compactQuoteStatusLabel(status)}
    </Badge>
  );
}
