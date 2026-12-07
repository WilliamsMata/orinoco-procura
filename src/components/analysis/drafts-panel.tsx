"use client";

import { useState } from "react";
import { Copy, Mail, RotateCcw, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { Draft } from "@/lib/procurement/schemas";

interface DraftsPanelProps {
  drafts: Draft[];
  bodies: Record<string, string>;
  onBodyChange: (draftId: string, body: string) => void;
  onResetDraft: (draftId: string) => void;
}

export function DraftsPanel({
  drafts,
  bodies,
  onBodyChange,
  onResetDraft,
}: DraftsPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<string | null>(null);

  const handleCopy = async (draft: Draft) => {
    const body = bodies[draft.id] ?? draft.body;
    try {
      await navigator.clipboard.writeText(
        `Para: ${draft.to}\nAsunto: ${draft.subject}\n\n${body}`,
      );
      setCopiedId(draft.id);
      setCopyErrorId(null);
    } catch {
      setCopyErrorId(draft.id);
      setCopiedId(null);
    }
  };

  if (drafts.length === 0) {
    return (
      <Card className="shadow-none">
        <CardHeader>
          <h2 className="font-mono text-xs tracking-widest uppercase">
            Borradores
          </h2>
          <CardDescription>Sin borradores para este análisis.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-mono text-xs tracking-widest uppercase">
          Borradores
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {drafts.length}{" "}
          {drafts.length === 1 ? "borrador editable" : "borradores editables"} ·
          revisión humana obligatoria antes de enviar
        </p>
      </div>

      <div className="flex items-start gap-1.5 rounded-md border border-border bg-muted/30 px-2.5 py-2 text-xs text-muted-foreground">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
        <span>
          Borradores editables — no se envían correos automáticamente. Tus
          ediciones se conservan al cambiar de pestaña.
        </span>
      </div>

      {drafts.map((draft) => {
        const body = bodies[draft.id] ?? draft.body;
        const modified = body !== draft.body;

        return (
          <Card key={draft.id} className="shadow-none">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium">
                      {draft.supplierName}
                    </h3>
                    <Badge
                      variant="outline"
                      className="h-6 overflow-visible px-2 py-0 leading-none whitespace-nowrap font-mono text-[11px]"
                    >
                      Cotización {draft.quoteId}
                    </Badge>
                    {modified ? (
                      <Badge
                        variant="outline"
                        className="h-6 overflow-visible border-warning/40 bg-warning/5 px-2 py-0 leading-none whitespace-nowrap font-mono text-[11px] text-warning-foreground"
                      >
                        Modificado
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription className="mt-1 font-mono text-[11px]">
                    {draft.subject}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {copyErrorId === draft.id ? (
                    <span className="text-[11px] text-destructive">
                      No se pudo copiar
                    </span>
                  ) : null}
                  {modified ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-11 sm:h-8"
                      onClick={() => onResetDraft(draft.id)}
                    >
                      <RotateCcw />
                      Restaurar generado
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-11 sm:h-8"
                    onClick={() => handleCopy(draft)}
                  >
                    <Copy />
                    {copiedId === draft.id ? "Copiado" : "Copiar borrador"}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Mail className="size-3.5" />
                {draft.to}
              </div>
              <Textarea
                rows={9}
                value={body}
                onChange={(event) =>
                  onBodyChange(draft.id, event.target.value)
                }
                aria-label={`Cuerpo del borrador para ${draft.supplierName}`}
                className="h-[200px] max-h-[320px] min-h-[200px] resize-y overflow-y-auto font-mono text-base leading-relaxed [field-sizing:fixed] sm:text-[13px]"
              />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
