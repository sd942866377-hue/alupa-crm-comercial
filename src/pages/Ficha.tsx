import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, MessageCircle, Navigation, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ConfirmarDialogo } from "@/components/ui/alert-dialog";
import { EstadoBadge } from "@/components/crm/EstadoBadge";
import { MapaSelector } from "@/components/crm/MapaSelector";
import { Agendar } from "@/components/crm/Agendar";
import { WhatsAppListo } from "@/components/crm/WhatsAppListo";
import { Fotos } from "@/components/crm/Fotos";
import { Cotizacion } from "@/components/crm/Cotizacion";
import { Vendedor } from "@/components/crm/Vendedor";
import { clienteQuery, contactosClienteQuery } from "@/components/crm/data";
import { colorEstado, colorResultado, fechaCorta, fechaHoraLima, mensajeError, RESULTADOS_VISITA, TIPOS_CONTACTO } from "@/lib/crm";
import { mananaLima } from "@/lib/agenda";
import { eProc, eRes, eTipo } from "@/lib/emojis";

function Dato({ label, valor }: { label: string; valor: string | null }) {
  if (!valor) return null;
  return <div><div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div><div className="whitespace-pre-wrap">{valor}</div></div>;
}

export default function Ficha() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: c, isLoading, error } = useQuery(clienteQuery(id));
  const contactos = useQuery(contactosClienteQuery(id));
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<string>("Llamada");
  const [nota, setNota] = useState("");
  const [waAbierto, setWaAbierto] = useState(false);
  const [resultado, setResultado] = useState<string>("Hecha");
  const [reprogramar, setReprogramar] = useState(mananaLima());
  const [llamada, setLlamada] = useState<"contesto" | "no_contesto">("contesto");
  const [preguntarLlamada, setPreguntarLlamada] = useState(false);
  const avisar = (r: { etapa?: string | null }, base: string) => {
    qc.invalidateQueries({ queryKey: ["contactos"] });
    qc.invalidateQueries({ queryKey: ["clientes"] });
    toast.success(r?.etapa ? `${base}. Pasó a: ${r.etapa}` : base);
  };
  const [detalleLlamada, setDetalleLlamada] = useState("");
  const anotarLlamada = useMutation({
    mutationFn: (res: "contesto" | "no_contesto") =>
      api<{ etapa?: string | null }>("contacto_crear", { method: "POST", body: { cliente_id: id, tipo: "Llamada", llamada: res, nota: `${res === "contesto" ? "Contestó" : "No contestó"}${detalleLlamada.trim() ? `. ${detalleLlamada.trim()}` : ""}` } }),
    onSuccess: (r) => { setPreguntarLlamada(false); setDetalleLlamada(""); avisar(r, "📞 Llamada anotada"); },
    onError: (e) => toast.error(mensajeError(e)),
  });

  const registrar = useMutation({
    mutationFn: async () => {
      return api<{ etapa?: string | null }>("contacto_crear", {
        method: "POST",
        body: { cliente_id: id, tipo, nota: nota.trim() || null, resultado: tipo === "Visita" ? resultado : null, reprogramar: tipo === "Visita" && resultado === "Reprogramada" ? reprogramar : null, llamada: tipo === "Llamada" ? llamada : null },
      });
    },
    onSuccess: (r) => {
      setNota(""); setAbierto(false);
      avisar(r, "Contacto registrado");
    },
    onError: (e) => toast.error(mensajeError(e)),
  });
  const vendido = useMutation({
    mutationFn: () => api<{ etapa?: string | null }>("vendido", { method: "PATCH", params: { id: id! } }),
    onSuccess: (r) => avisar(r, "🎉 ¡Venta cerrada!"),
    onError: (e) => toast.error(mensajeError(e)),
  });
  const [motivo, setMotivo] = useState("");
  const noQuiere = useMutation({
    mutationFn: () => api<{ etapa?: string | null }>("no_quiere", { method: "PATCH", params: { id: id! }, body: { motivo: motivo.trim() || null } }),
    onSuccess: (r) => { setMotivo(""); avisar(r, "🙅 Cierre anotado"); },
    onError: (e) => toast.error(mensajeError(e)),
  });
  const eliminar = useMutation({
    mutationFn: async () => {
      await api("eliminar", { method: "DELETE", params: { id } });
    },
    onSuccess: () => {
      qc.removeQueries({ queryKey: ["clientes", id] });
      qc.invalidateQueries({ queryKey: ["clientes"] });
      qc.invalidateQueries({ queryKey: ["contactos"] });
      toast.success("Cliente eliminado");
      navigate("/clientes", { replace: true });
    },
    onError: (e) => toast.error(mensajeError(e)),
  });

  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!c) return <p>{error ? mensajeError(error) : "Cliente no encontrado."} <Link to="/clientes" className="text-primary underline">Volver</Link></p>;
  const hayUbicacion = c.latitud != null && c.longitud != null;
  const linkMapa = hayUbicacion ? `https://www.google.com/maps/search/?api=1&query=${c.latitud},${c.longitud}` : c.maps_url;
  const tel = c.telefono.replace(/\D/g, "");
  const waNumero = /^9\d{8}$/.test(tel) ? `51${tel}` : tel.length > 9 ? tel : null;
  const grande = "flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold";

  return (
    <div className="space-y-5">
      <div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <h1 className="text-2xl font-bold">{c.nombre_apellido}</h1>
          <EstadoBadge estado={c.estado} />
        </div>
        <p className="text-muted-foreground">{[c.tipo, c.distrito].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 text-sm"><span className="text-muted-foreground">Procedencia: </span><span className="font-semibold">{c.procedencia?.trim() ? `${eProc(c.procedencia)} ${c.procedencia.trim()}` : "Sin procedencia (elígela en Editar)"}</span></p>
        <Vendedor c={c} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${tel}`} onClick={() => setPreguntarLlamada(true)} className={`${grande} bg-primary text-primary-foreground`}><Phone className="h-6 w-6" />Llamar</a>
        {waNumero ? (
          <button type="button" onClick={() => setWaAbierto((x) => !x)} className={`${grande} text-primary-foreground`} style={{ background: "var(--estado-cliente)" }}><MessageCircle className="h-6 w-6" />WhatsApp</button>
        ) : (
          <span className={`${grande} bg-muted text-muted-foreground`}><MessageCircle className="h-6 w-6" />Sin WhatsApp</span>
        )}
        {linkMapa ? (
          <a href={linkMapa} target="_blank" rel="noreferrer" className={`${grande} bg-gold text-gold-foreground`}><Navigation className="h-6 w-6" />Cómo llegar</a>
        ) : (
          <span className={`${grande} bg-muted text-muted-foreground`}><Navigation className="h-6 w-6" />Sin ubicación</span>
        )}
      </div>
      {preguntarLlamada && (
        <section className="space-y-3 rounded-2xl border-2 border-primary bg-card p-4 shadow-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <h2 className="font-semibold">📞 ¿Cómo te fue con la llamada?</h2>
            <button type="button" onClick={() => setPreguntarLlamada(false)} className="text-sm font-semibold text-primary">Cerrar</button>
          </div>
          <Input aria-label="Detalle de la llamada" placeholder="Detalle para la próxima llamada (opcional): colgó al oír mi nombre, etc." className="h-12 text-base" value={detalleLlamada} onChange={(e) => setDetalleLlamada(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12 text-base" disabled={anotarLlamada.isPending} onClick={() => anotarLlamada.mutate("contesto")}>✅ Contestó</Button>
            <Button variant="outline" className="h-12 text-base" disabled={anotarLlamada.isPending} onClick={() => anotarLlamada.mutate("no_contesto")}>❌ No contestó</Button>
          </div>
          <p className="text-xs text-muted-foreground">Se anota en el historial y el cliente avanza en tu seguimiento.</p>
        </section>
      )}
      {waAbierto && waNumero && <WhatsAppListo c={c} numero={waNumero} onCerrar={() => setWaAbierto(false)} />}
      <section className="space-y-3 rounded-2xl bg-card p-4 shadow-sm">
        <Dato label="Celular" valor={c.telefono} />
        <Dato label="Correo" valor={c.correo} />
        <Dato label="Dirección" valor={c.direccion} />
        <Dato label="Observaciones" valor={c.observaciones} />
        <div className="grid grid-cols-2 gap-3">
          <Dato label="Estado de llamada" valor={c.estado_llamada?.trim() || null} />
          <Dato label="Seguimiento" valor={c.seguimiento?.trim() || null} />
          <Dato label="Resultado último contacto" valor={c.resultado?.trim() || null} />
          <Dato label="Próxima acción" valor={c.proxima_accion ? fechaCorta(c.proxima_accion) : null} />
          <Dato label="Última llamada" valor={c.ultima_llamada ? fechaHoraLima(c.ultima_llamada) : null} />
          <Dato label="Fecha de llamada" valor={c.fecha_llamada ? fechaCorta(c.fecha_llamada) : null} />
          <Dato label="Fecha de visita" valor={c.fecha_visita ? fechaCorta(c.fecha_visita) : null} />
          <Dato label="Fecha de recolección" valor={c.fecha_recoleccion ? fechaCorta(c.fecha_recoleccion) : null} />
          <Dato label="Fecha de cierre" valor={c.fecha_cierre ? fechaCorta(c.fecha_cierre) : null} />
          <Dato label="WhatsApp enviado" valor={c.whatsapp_enviado ? "Sí" : null} />
          <Dato label="En tu base desde" valor={fechaCorta(c.created_at)} />
        </div>
        {hayUbicacion ? (
          <MapaSelector lat={c.latitud} lng={c.longitud} color={colorEstado(c.estado)} className="h-44 w-full overflow-hidden rounded-xl border" />
        ) : c.maps_url ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />Tiene link de Google Maps (usa Cómo llegar)</p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />Sin ubicación guardada</p>
        )}
      </section>

      <Agendar c={c} />
      {["Cierre ganado", "Cliente"].includes((c.estado ?? "").trim()) ? (
        <p className="rounded-2xl bg-card p-4 text-center text-lg font-semibold shadow-sm">🎉 Vendido{c.fecha_cierre ? ` el ${fechaCorta(String(c.fecha_cierre).slice(0, 10))}` : ""}</p>
      ) : ["No quiere", "TelpNoExiste"].includes((c.estado ?? "").trim()) ? (
        <p className="rounded-2xl bg-card p-4 text-center text-lg font-semibold shadow-sm">🙅 No quiere la oferta{c.fecha_cierre ? ` (cerrado el ${fechaCorta(String(c.fecha_cierre).slice(0, 10))})` : ""}</p>
      ) : (
        <section className="space-y-2">
          <p className="text-sm font-semibold text-muted-foreground">🏁 Cerrar el embudo</p>
          <div className="grid grid-cols-2 gap-2">
            <ConfirmarDialogo
              trigger={<Button className="h-14 w-full text-lg">🎉 Vendido</Button>}
              titulo={`¿${c.nombre_apellido || "Este cliente"} ya compró?`}
              descripcion="Pasará a Vendido con la fecha de hoy y saldrá de tus pendientes."
              textoAccion="Sí, vendido"
              onConfirmar={() => vendido.mutate()}
            />
            <ConfirmarDialogo
              trigger={<Button variant="outline" className="h-14 w-full text-lg">🙅 No quiere</Button>}
              titulo={`¿${c.nombre_apellido || "Este cliente"} no quiere la oferta?`}
              descripcion="Pasará a No quiere con la fecha de hoy y saldrá de tus pendientes. Si quieres, escribe abajo el motivo antes de confirmar."
              textoAccion="Sí, no quiere"
              onConfirmar={() => noQuiere.mutate()}
            />
          </div>
          <Input aria-label="Motivo" placeholder="Motivo si no quiere (opcional): precio, ya tiene, etc." className="h-12 text-base" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </section>
      )}
      <Cotizacion key={`${c.monto_cotizacion}|${c.estado_cotizacion}`} c={c} />
      <Fotos clienteId={c.id} fotos={c.fotos ?? []} />

      <section className="space-y-3">
        <Button className="h-14 w-full bg-gold text-lg text-gold-foreground hover:bg-gold/90" onClick={() => setAbierto((x) => !x)}>
          <Plus className="h-5 w-5" /> Registrar contacto
        </Button>
        {abierto && (
          <div className="space-y-3 rounded-2xl bg-card p-4 shadow-sm">
            <div className="grid grid-cols-3 gap-2">
              {TIPOS_CONTACTO.map((t) => (
                <button key={t} type="button" onClick={() => setTipo(t)}
                  className={`h-12 rounded-lg border font-medium ${tipo === t ? "border-primary bg-primary text-primary-foreground" : ""}`}>{eTipo(t)} {t}</button>
              ))}
            </div>
            {tipo === "Visita" && (
              <div className="space-y-2">
                <p className="text-sm font-medium">🏠 ¿Cómo fue la visita?</p>
                <div className="grid grid-cols-2 gap-2">
                  {RESULTADOS_VISITA.map((r) => (
                    <button key={r} type="button" onClick={() => setResultado(r)}
                      className={`h-11 rounded-lg border text-sm font-medium ${resultado === r ? "text-primary-foreground" : ""}`}
                      style={resultado === r ? { background: colorResultado(r), borderColor: colorResultado(r) } : undefined}>{eRes(r)} {r}</button>
                  ))}
                </div>
                {resultado === "Reprogramada" && (
                  <label className="block text-sm">Nueva fecha
                    <input type="date" value={reprogramar} onChange={(e) => setReprogramar(e.target.value)} className="mt-1 h-11 w-full rounded-md border bg-card px-3 text-base" />
                  </label>
                )}
              </div>
            )}
            {tipo === "Llamada" && (
              <div className="space-y-2">
                <p className="text-sm font-medium">📞 ¿Contestó?</p>
                <div className="grid grid-cols-2 gap-2">
                  {([["contesto", "✅ Contestó"], ["no_contesto", "❌ No contestó"]] as const).map(([v, t]) => (
                    <button key={v} type="button" onClick={() => setLlamada(v)}
                      className={`h-11 rounded-lg border text-sm font-medium ${llamada === v ? "border-primary bg-primary text-primary-foreground" : ""}`}>{t}</button>
                  ))}
                </div>
              </div>
            )}
            <Textarea aria-label="Nota" placeholder="Nota (opcional)" rows={3} className="text-base" value={nota} onChange={(e) => setNota(e.target.value)} />
            <Button className="h-12 w-full text-base" disabled={registrar.isPending} onClick={() => registrar.mutate()}>
              {registrar.isPending ? "Guardando…" : "Guardar contacto"}
            </Button>
          </div>
        )}
        <h2 className="pt-2 font-semibold">🕘 Historial de contactos</h2>
        <ul className="space-y-2">
          {contactos.data?.length === 0 && <li className="rounded-xl bg-card p-3 text-sm text-muted-foreground">Sin contactos registrados en la app.</li>}
          {contactos.data?.map((k) => (
            <li key={k.id} className="rounded-xl bg-card p-3 shadow-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <span className="flex flex-wrap items-center gap-2 font-medium">{eTipo(k.tipo)} {k.tipo}
                  {k.resultado && <span className="rounded-full px-2 py-0.5 text-xs text-white" style={{ background: colorResultado(k.resultado) }}>{eRes(k.resultado)} {k.resultado}</span>}
                </span>
                <span className="text-sm text-muted-foreground">{fechaHoraLima(k.fecha_hora)}</span>
              </div>
              {k.nota && <p className="mt-1 whitespace-pre-wrap text-sm">{k.nota}</p>}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Link to={`/editar/${id}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-secondary text-base font-medium text-secondary-foreground">
          <Pencil className="h-5 w-5" />Editar
        </Link>
        <ConfirmarDialogo
          trigger={<Button variant="destructive" className="h-12 text-base"><Trash2 className="h-5 w-5" />Eliminar</Button>}
          titulo={`¿Eliminar a ${c.nombre_apellido}?`}
          descripcion="Se borrará junto con sus contactos y fotos. Esto no se puede deshacer."
          textoAccion="Sí, eliminar"
          onConfirmar={() => eliminar.mutate()}
        />
      </div>
    </div>
  );
}
