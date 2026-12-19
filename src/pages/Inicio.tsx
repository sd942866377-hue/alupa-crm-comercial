import { Link, Navigate } from "react-router-dom";
import { useYo } from "@/App";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { clientesQuery, contactosRangoQuery } from "@/components/crm/data";
import { colorEstado, PROCEDENCIAS, soles, diaLima, fechaCorta, horaLima, mensajeError, mesLima, rangoDia, rangoMes } from "@/lib/crm";
import { actividades, CERRADOS, contar, esOlvidado } from "@/lib/actividad";
import { CalendarioMes } from "@/components/crm/CalendarioMes";
import { eProc, eTipo } from "@/lib/emojis";

function Tarjeta({ titulo, valor, destacada, to, onClick, abierta }: {
  titulo: string; valor: number | string; destacada?: boolean; to?: string; onClick?: () => void; abierta?: boolean;
}) {
  const cls = `block w-full rounded-2xl p-4 text-left shadow-sm ${destacada ? "bg-primary text-primary-foreground" : "bg-card"} ${abierta ? "ring-2 ring-gold" : ""}`;
  const cuerpo = (
    <>
      <div className={`text-4xl font-bold ${destacada ? "text-gold" : "text-primary"}`}>{valor}</div>
      <div className={`mt-1 flex items-center justify-between gap-1 text-sm ${destacada ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
        <span>{titulo}</span>
        {onClick && <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${abierta ? "rotate-180" : ""}`} />}
      </div>
    </>
  );
  if (onClick) return <button type="button" onClick={onClick} aria-expanded={abierta} className={cls}>{cuerpo}</button>;
  return to ? <Link to={to} className={cls}>{cuerpo}</Link> : <div className={cls}>{cuerpo}</div>;
}

type Fila = { key: string; id: string; nombre: string; detalle: string; lado: string };

function Desplegable({ titulo, filas, onCerrar }: { titulo: string; filas: Fila[]; onCerrar: () => void }) {
  const [cuantos, setCuantos] = useState(15);
  return (
    <section className="rounded-2xl border-2 border-gold bg-card p-4 shadow-sm">
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="truncate font-semibold">{titulo} ({filas.length})</h2>
        <button type="button" onClick={onCerrar} className="text-sm font-semibold text-primary">Cerrar</button>
      </div>
      {filas.length === 0 && <p className="text-sm text-muted-foreground">No hay nada en este mes.</p>}
      <ul className="divide-y">
        {filas.slice(0, cuantos).map((f) => (
          <li key={f.key}>
            <Link to={`/clientes/${f.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{f.nombre}</span>
                <span className="text-xs text-muted-foreground">{f.detalle}</span>
              </span>
              <span className="text-sm font-semibold text-primary">{f.lado}</span>
            </Link>
          </li>
        ))}
      </ul>
      {filas.length > cuantos && (
        <button type="button" onClick={() => setCuantos(cuantos + 15)}
          className="mt-2 w-full rounded-lg bg-muted py-2 text-sm font-semibold text-primary">
          Ver 15 más (quedan {filas.length - cuantos})
        </button>
      )}
    </section>
  );
}

function Desglose({ titulo, filas, param, color, max = 99 }: {
  titulo: string; filas: [string, number][]; param: string; color?: (k: string) => string; max?: number;
}) {
  const tope = Math.max(1, ...filas.map((f) => f[1]));
  return (
    <section className="rounded-2xl bg-card p-4 shadow-sm">
      <h2 className="mb-3 font-semibold">{titulo}</h2>
      <ul className="space-y-1">
        {filas.slice(0, max).map(([k, n]) => (
          <li key={k}>
            <Link to={`/clientes?${param}=${encodeURIComponent(k)}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-1 py-1.5 active:bg-muted">
              <span className="min-w-0">
                <span className="block truncate text-sm">{k}</span>
                <span className="mt-1 block h-2 rounded-full" style={{ width: `${(n / tope) * 100}%`, background: color?.(k) ?? "var(--primary)" }} />
              </span>
              <span className="flex items-center gap-1 font-semibold">{n}<ChevronRight className="h-4 w-4 text-muted-foreground" /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Inicio() {
  const hoy = diaLima(new Date());
  const [mes, setMesBase] = useState(mesLima(new Date()));
  const [dia, setDia] = useState<string | null>(hoy);
  const setMes = (m: string) => { setMesBase(m); setDia(m === hoy.slice(0, 7) ? hoy : null); };
  const rm = rangoMes(mes);
  const { data: yo } = useYo();
  const clientes = useQuery(clientesQuery());
  const contactosMes = useQuery(contactosRangoQuery(rm.inicio, rm.fin));
  const rd = rangoDia(hoy);
  const contactosHoy = useQuery(contactosRangoQuery(rd.inicio, rd.fin));
  const lista = clientes.data ?? [];
  const nombres = new Map(lista.map((c) => [c.id, c.nombre_apellido]));
  const act = actividades(lista, [...(contactosMes.data ?? []), ...(contactosHoy.data ?? [])]);
  const actMes = act.filter((a) => a.dia.slice(0, 7) === mes);
  const actHoy = act.filter((a) => a.dia === hoy).sort((a, b) => ((a.hora ?? "") < (b.hora ?? "") ? 1 : -1));
  const fechaAlta = (c: (typeof lista)[number]) => c.fecha_recoleccion?.slice(0, 10) ?? diaLima(c.created_at);
  const nuevosLista = lista.filter((c) => fechaAlta(c).slice(0, 7) === mes).sort((a, b) => (fechaAlta(a) < fechaAlta(b) ? 1 : -1));
  const nuevosMes = nuevosLista.length;
  const [abierto, setAbierto] = useState<"contactos" | "nuevos" | null>(null);
  const alternar = (k: "contactos" | "nuevos") => setAbierto(abierto === k ? null : k);
  const pendientes = lista
    .filter((c) => c.proxima_accion && c.proxima_accion.slice(0, 10) <= hoy && !CERRADOS.includes((c.estado ?? "").trim()))
    .sort((a, b) => (a.proxima_accion! < b.proxima_accion! ? 1 : -1));
  const cargando = clientes.isLoading ? "…" : null;
  const esMesActual = mes === mesLima(new Date());
  const nombreMes = new Date(`${mes}-15T12:00:00-05:00`).toLocaleDateString("es-PE", { month: "long", year: "numeric", timeZone: "America/Lima" });

  const olvidados = lista.filter((c) => esOlvidado(c, hoy));
  const procDe = new Map(lista.map((c) => [c.id, c.procedencia?.trim() || "Sin procedencia"]));
  const porProc = new Map<string, { nuevos: number; contactos: number }>();
  const fila = (k: string) => porProc.get(k) ?? porProc.set(k, { nuevos: 0, contactos: 0 }).get(k)!;
  for (const p of PROCEDENCIAS) fila(p);
  for (const c of nuevosLista) fila(c.procedencia?.trim() || "Sin procedencia").nuevos += 1;
  for (const a of actMes) fila(procDe.get(a.cliente_id) ?? "Sin procedencia").contactos += 1;
  const tablaProc = [...porProc.entries()].filter(([k, v]) => (PROCEDENCIAS as readonly string[]).includes(k) || v.nuevos || v.contactos);
  const agendadosMes = lista.filter((c) => c.proxima_accion?.slice(0, 7) === mes && !CERRADOS.includes((c.estado ?? "").trim()));

  if (yo?.rol === "jefe" && yo.importar_airtable) return <Navigate to="/importar" replace />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold">📊 Resumen</h1>
        <input type="month" aria-label="Mes" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)}
          className="h-11 rounded-lg border bg-card px-3 text-base" />
      </div>
      {clientes.error && <p className="rounded-xl bg-card p-4 text-destructive">{mensajeError(clientes.error)}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Tarjeta titulo="👥 Clientes en tu base" valor={cargando ?? lista.length} destacada to="/clientes" />
        <Tarjeta titulo="📍 Contactos de hoy" valor={cargando ?? actHoy.length} destacada />
        <Tarjeta titulo={esMesActual ? "📞 Contactos del mes" : `📞 Contactos · ${nombreMes}`} valor={cargando ?? actMes.length}
          onClick={() => alternar("contactos")} abierta={abierto === "contactos"} />
        <Tarjeta titulo={esMesActual ? "🆕 Clientes nuevos del mes" : `🆕 Nuevos · ${nombreMes}`} valor={cargando ?? nuevosMes}
          onClick={() => alternar("nuevos")} abierta={abierto === "nuevos"} />
      </div>

      {abierto === "contactos" && (
        <Desplegable key={`c${mes}`} titulo={`📞 Contactos de ${nombreMes}`} onCerrar={() => setAbierto(null)}
          filas={[...actMes].sort((a, b) => ((a.hora ?? a.dia) < (b.hora ?? b.dia) ? 1 : -1)).map((a) => ({
            key: `${a.cliente_id}|${a.dia}|${a.tipo}`, id: a.cliente_id, nombre: nombres.get(a.cliente_id) ?? "Cliente",
            detalle: `${eTipo(a.tipo)} ${a.tipo}`, lado: `${fechaCorta(a.dia)}${a.hora ? ` ${horaLima(a.hora)}` : ""}`,
          }))} />
      )}
      {abierto === "nuevos" && (
        <Desplegable key={`n${mes}`} titulo={`🆕 Clientes nuevos de ${nombreMes}`} onCerrar={() => setAbierto(null)}
          filas={nuevosLista.map((c) => ({
            key: c.id, id: c.id, nombre: c.nombre_apellido,
            detalle: [c.estado?.trim(), c.distrito].filter(Boolean).join(" · ") || "Sin etapa", lado: fechaCorta(fechaAlta(c)),
          }))} />
      )}

      {pendientes.length > 0 && (
        <section className="rounded-2xl border-2 border-gold bg-card p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">⏰ Por hacer hoy o atrasados ({pendientes.length})</h2>
          <ul className="divide-y">
            {pendientes.slice(0, 8).map((c) => (
              <li key={c.id}>
                <Link to={`/clientes/${c.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.nombre_apellido}</span>
                    <span className="text-xs text-muted-foreground">{[c.estado?.trim(), c.distrito].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="text-sm font-semibold text-primary">{fechaCorta(c.proxima_accion!)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {pendientes.length > 8 && <Link to="/clientes?pendientes=1" className="mt-2 block text-sm font-semibold text-primary">Ver los {pendientes.length}</Link>}
        </section>
      )}

      <section className="rounded-2xl bg-card p-4 shadow-sm">
        <h2 className="mb-3 font-semibold capitalize">🧭 Procedencia · {nombreMes}</h2>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-xs text-muted-foreground">Procedencia</span>
          <span className="text-right text-xs text-muted-foreground">Nuevos</span>
          <span className="text-right text-xs text-muted-foreground">Contactos</span>
          {tablaProc.map(([k, v]) => (
            <Link key={k} to={`/clientes?procedencia=${encodeURIComponent(k)}&paso=por-contactar`} className="contents">
              <span className="truncate py-1.5 font-medium">{eProc(k)} {k}</span>
              <span className="py-1.5 text-right font-semibold text-primary">{v.nuevos}</span>
              <span className="py-1.5 text-right font-semibold text-primary">{v.contactos}</span>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Nuevos: clientes que entraron este mes. Contactos: visitas, llamadas y WhatsApp del mes. Toca una fila para ver esos clientes.</p>
      </section>

      <Link to="/cierres" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl bg-card p-4 shadow-sm">
        <span className="min-w-0">
          <span className="block font-semibold">🏁 Cierres del embudo</span>
          <span className="text-sm text-muted-foreground">Vendidos y los que no quieren la oferta</span>
        </span>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </Link>

      {olvidados.length > 0 && (
        <Link to="/clientes?olvidados=1" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border-2 border-destructive/40 bg-card p-4 shadow-sm">
          <span className="min-w-0">
            <span className="block font-semibold">😴 Clientes olvidados ({olvidados.length})</span>
            <span className="text-sm text-muted-foreground">Sin contacto hace más de 30 días y sin fecha agendada</span>
          </span>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </Link>
      )}

      <CalendarioMes mes={mes} hoy={hoy} actividades={actMes} agendados={agendadosMes} nombres={nombres}
        dia={dia} onDia={setDia} onMes={setMes} titulo={nombreMes} />

      <section className="space-y-2">
        <h2 className="font-semibold">📍 Contactos de hoy</h2>
        {!clientes.isLoading && actHoy.length === 0 && <p className="rounded-xl bg-card p-4 text-muted-foreground">Aún no hay contactos hoy.</p>}
        {actHoy.map((a) => (
          <Link key={`${a.cliente_id}${a.tipo}`} to={`/clientes/${a.cliente_id}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-card p-4 shadow-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium">{nombres.get(a.cliente_id) ?? "Cliente"}</span>
              <span className="text-sm text-muted-foreground">{eTipo(a.tipo)} {a.tipo}</span>
            </span>
            <span className="font-semibold text-primary">{a.hora ? horaLima(a.hora) : ""}</span>
          </Link>
        ))}
      </section>

      {lista.length > 0 && (
        <>
          <Desglose titulo="🎯 Por etapa comercial" param="etapa" filas={contar(lista, (c) => c.estado, "Sin etapa")} color={colorEstado} />
          <Desglose titulo="📞 Por estado de llamada" param="llamada" filas={contar(lista, (c) => c.estado_llamada, "Sin estado")} />
          <Desglose titulo="🗺️ Por distrito" param="distrito" filas={contar(lista, (c) => c.distrito, "Sin distrito")} max={10} />
          <Desglose titulo={`💰 Cotizaciones · abiertas ${soles(lista.filter((c) => ["Enviada", "Negociando"].includes(c.estado_cotizacion ?? "")).reduce((t, c) => t + (c.monto_cotizacion ?? 0), 0))}`}
            param="cotizacion" filas={contar(lista.filter((c) => c.estado_cotizacion), (c) => c.estado_cotizacion)} />
          <Desglose titulo="🧭 Por procedencia" param="procedencia" filas={contar(lista, (c) => c.procedencia, "Sin procedencia")} />
        </>
      )}
    </div>
  );
}
