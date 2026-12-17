import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Cliente } from "@/components/crm/data";
import { plantillas, tratoSugerido, type Trato } from "@/lib/mensajes";
import { mensajeError } from "@/lib/crm";

/** Elige un mensaje, cámbialo si quieres y se abre WhatsApp con el texto escrito. Tú lo envías. */
export function WhatsAppListo({ c, numero, onCerrar }: { c: Cliente; numero: string; onCerrar: () => void }) {
  const qc = useQueryClient();
  const [trato, setTrato] = useState<Trato>(tratoSugerido(c.nombre_apellido));
  const lista = plantillas(c, trato);
  const [elegida, setElegida] = useState(lista[0].id);
  const [texto, setTexto] = useState(lista[0].texto);
  const cambiarTrato = (t: Trato) => {
    setTrato(t);
    const p = plantillas(c, t).find((x) => x.id === elegida);
    if (p) setTexto(p.texto);
  };
  const [anotar, setAnotar] = useState(true);

  const registrar = useMutation({
    mutationFn: (t: string) => api<{ etapa?: string | null }>("contacto_crear", { method: "POST", body: { cliente_id: c.id, tipo: "WhatsApp", nota: `Mensaje: ${t}` } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["contactos"] }); qc.invalidateQueries({ queryKey: ["clientes"] }); toast.success(r?.etapa ? `💬 Anotado. Pasó a: ${r.etapa}` : "💬 Anotado en tu seguimiento"); },
    onError: (e) => toast.error(mensajeError(e)),
  });

  const abrir = () => {
    const t = texto.trim();
    if (!t) return;
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(t)}`, "_blank", "noopener");
    if (anotar) registrar.mutate(t);
    onCerrar();
  };

  return (
    <section className="space-y-3 rounded-2xl border-2 bg-card p-4 shadow-sm" style={{ borderColor: "var(--estado-cliente)" }}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><MessageCircle className="h-5 w-5" />💬 Mensaje de WhatsApp</h2>
        <button type="button" onClick={onCerrar} className="text-sm font-semibold text-primary">Cerrar</button>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Hablarle de:</span>
        {(["tu", "usted"] as Trato[]).map((t) => (
          <button key={t} type="button" onClick={() => cambiarTrato(t)}
            className={`h-9 rounded-full border px-3 font-medium ${trato === t ? "border-primary bg-primary text-primary-foreground" : ""}`}>{t === "tu" ? "Tú" : "Usted"}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {lista.map((p) => (
          <button key={p.id} type="button" onClick={() => { setElegida(p.id); setTexto(p.texto); }}
            className={`h-10 rounded-full border px-3 text-sm font-medium ${elegida === p.id ? "border-primary bg-primary text-primary-foreground" : ""}`}>{p.titulo}</button>
        ))}
      </div>
      <Textarea aria-label="Mensaje" rows={12} className="text-base" value={texto} onChange={(e) => setTexto(e.target.value)} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5" checked={anotar} onChange={(e) => setAnotar(e.target.checked)} />
        Anotar en el historial como WhatsApp
      </label>
      <Button className="h-12 w-full text-base text-primary-foreground" style={{ background: "var(--estado-cliente)" }} onClick={abrir} disabled={!texto.trim()}>
        <Send className="h-5 w-5" />Abrir WhatsApp con el mensaje
      </Button>
      <p className="text-xs text-muted-foreground">Se abre WhatsApp con el texto escrito. Tú lo revisas y lo envías.</p>
    </section>
  );
}
