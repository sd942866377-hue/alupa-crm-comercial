import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AlarmClock, BellRing } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Cliente } from "@/components/crm/data";
import { enlaceCalendario, mananaLima } from "@/lib/agenda";
import { fechaCorta, mensajeError } from "@/lib/crm";

/** Agenda la próxima visita o llamada y abre tu Google Calendar para que te avise con alarma. */
export function Agendar({ c }: { c: Cliente }) {
  const qc = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [dia, setDia] = useState(c.proxima_accion?.slice(0, 10) ?? mananaLima());
  const [hora, setHora] = useState("10:00");
  const [tipo, setTipo] = useState("Visita");

  const guardar = useMutation({
    mutationFn: () => api<{ etapa?: string | null }>("agendar", { method: "PATCH", params: { id: c.id }, body: { fecha: dia } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      toast.success(`Agendado para el ${fechaCorta(dia)}${r?.etapa ? `. Pasó a: ${r.etapa}` : ""}`);
      setAbierto(false);
    },
    onError: (e) => toast.error(mensajeError(e)),
  });

  const agendar = () => {
    if (!dia || !hora) return;
    // Se abre en el mismo toque para que el celular no lo bloquee.
    window.open(enlaceCalendario(c, tipo, dia, hora), "_blank", "noopener");
    guardar.mutate();
  };

  return (
    <section className="rounded-2xl bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold"><AlarmClock className="h-5 w-5 text-primary" />⏰ Agendar con aviso</h2>
          <p className="text-sm text-muted-foreground">
            {c.proxima_accion ? `📅 Agendado para el ${fechaCorta(c.proxima_accion)}` : "Sin fecha agendada"}
          </p>
        </div>
        <Button variant="outline" className="h-11" onClick={() => setAbierto((x) => !x)}>{abierto ? "Cerrar" : "Agendar"}</Button>
      </div>
      {abierto && (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {["Visita", "Llamada"].map((t) => (
              <button key={t} type="button" onClick={() => setTipo(t)}
                className={`h-11 rounded-lg border font-medium ${tipo === t ? "border-primary bg-primary text-primary-foreground" : ""}`}>{t === "Visita" ? "🏠" : "📞"} {t}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">Día<Input type="date" value={dia} onChange={(e) => setDia(e.target.value)} className="mt-1 h-11 text-base" /></label>
            <label className="text-sm">Hora<Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="mt-1 h-11 text-base" /></label>
          </div>
          <Button className="h-12 w-full text-base" disabled={guardar.isPending || !dia || !hora} onClick={agendar}>
            <BellRing className="h-5 w-5" />{guardar.isPending ? "Guardando…" : "Agendar y poner alarma"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Se guarda la fecha en tu Airtable y se abre tu Google Calendar con los datos del cliente. Toca Guardar ahí y el calendario te avisará antes, con tu aviso de siempre.
          </p>
        </div>
      )}
    </section>
  );
}
