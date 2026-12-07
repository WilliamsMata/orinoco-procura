import { FileSearch, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface NoQuotesStateProps {
  aiRequested: boolean;
  onUseExample: () => void;
}

export function NoQuotesState({
  aiRequested,
  onUseExample,
}: NoQuotesStateProps) {
  return (
    <Card className="shadow-none">
      <CardContent className="flex flex-col items-start gap-3 p-4">
        <div className="flex items-center gap-2">
          <FileSearch className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">
            No encontramos una cotización en el texto
          </h2>
        </div>
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
          No necesitas una plantilla. El campo acepta texto libre: incluye al
          menos potencia (kW o kVA) y precio con moneda. También detectamos
          entrega y garantía si están presentes.
        </p>
        <pre className="w-full overflow-x-auto rounded-md border border-border bg-muted/30 p-2 font-mono text-xs whitespace-pre-wrap">
          {`Proveedor A: 1.200 kW COP, USD 185.000, entrega 21 días, garantía 12 meses`}
        </pre>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-8"
            onClick={onUseExample}
          >
            <RotateCcw />
            Usar ejemplo
          </Button>
          <span className="text-[11px] text-muted-foreground">
            También puedes pegar varias cotizaciones separadas por párrafos.
          </span>
        </div>
        {aiRequested ? (
          <p className="text-[11px] text-muted-foreground">
            No se llamó a la IA en este intento para evitar costos
            innecesarios.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
