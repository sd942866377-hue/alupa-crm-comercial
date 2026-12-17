import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Cliente } from "@/components/crm/data";
import { ESTADOS_COTIZACION, mensajeError, soles } from "@/lib/crm";
import { eCot } from "@/lib/emojis";

export function Cotizacion({ c }: { c: Cliente }) {
  const qc = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [monto, setMonto] = useState(c.monto_cotizacion != null ? String(c.monto_cotizacion) : "");
  const [estado, setEstado] = useState<string | null>(c.estado_cotizacion ?? "Por enviar");

  const guardar = useMutation({
    mutationFn: () => api<{ etapa?: string | null }>("cotizacion", { method: "PATCH", params: { id: c.id }, body: { monto: monto.trim() === "" ? null : Number(monto.replace(",", ".")), estado } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      toast.success(r?.etapa === "Cierre ganado" ? "🎉 ¡Venta cerrada! Pasó a: Vendido" : `Cotización guardada${r?.etapa ? `. Pasó a: ${r.etapa}` : ""}`);
      setEditando(false);
    },
    onError: (e) => toast.error(mensajeError(e)),
  });

  const hay = c.monto_cotizacion != null || c.estado_cotizacion;
  return (
    <section className="rounded-2xl bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold"><FileText className="h-5 w-5 text-primary" />💰 Cotización</h2>
          <p className="text-sm text-muted-foreground">
            {hay ? [c.monto_cotizacion != null ? soles(c.monto_cotizacion) : null, c.estado_cotizacion ? `${eCot(c.estado_cotizacion)} ${c.estado_cotizacion}` : null].filter(Boolean).join(" · ") : "Sin cotización"}
          </p>
        </div>
        <Button variant="outline" className="h-11" onClick={() => setEditando((x) => !x)}>{editando ? "Cerrar" : hay ? "Cambiar" : "Agregar"}</Button>
      </div>
      {editando && (
        <div className="mt-3 space-y-3">
          <label className="block text-sm">Monto en soles
            <Input inputMode="decimal" placeholder="Ej. 1200" value={monto} onChange={(e) => setMonto(e.target.value.replace(/[^\d.,]/g, ""))} className="mt-1 h-11 text-base" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {ESTADOS_COTIZACION.map((e) => (
              <button key={e} type="button" onClick={() => setEstado(e)}
                className={`h-11 rounded-lg border text-sm font-medium ${estado === e ? "border-primary bg-primary text-primary-foreground" : ""}`}>{eCot(e)} {e}</button>
            ))}
          </div>
          <Button className="h-12 w-full text-base" disabled={guardar.isPending} onClick={() => guardar.mutate()}>
            {guardar.isPending ? "Guardando…" : "Guardar cotización"}
          </Button>
        </div>
      )}
    </section>
  );
}
