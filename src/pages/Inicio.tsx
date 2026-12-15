import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronRight } from "lucide-react";
import { clientesQuery, contactosRangoQuery } from "@/components/crm/data";
import { colorEstado, diaLima, fechaCorta, horaLima, mensajeError, mesLima, rangoDia, rangoMes } from "@/lib/crm";
import { actividades, CERRADOS, contar } from "@/lib/actividad";

function Tarjeta({ titulo, valor, destacada, to }: { titulo: string; valor: number | string; destacada?: boolean; to?: string }) {
  const cls = `block rounded-2xl p-4 shadow-sm ${destacada ? "bg-primary text-primary-foreground" : "bg-card"}`;
  const cuerpo = (
    <>
      <div className={`text-4xl font-bold ${destacada ? "text-gold" : "text-primary"}`}>{valor}</div>
      <div className={`mt-1 text-sm ${destacada ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{titulo}</div>
    </>
  );
  return to ? <Link to={to} className={cls}>{cuerpo}</Link> : <div className={cls}>{cuerpo}</div>;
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
  const [mes, setMes] = useState(mesLima(new Date()));
  const rm = rangoMes(mes);
  const clientes = useQuery(clientesQuery());
  const contactosMes = useQuery(contactosRangoQuery(rm.inicio, rm.fin));
  const rd = rangoDia(hoy);
  const contactosHoy = useQuery(contactosRangoQuery(rd.inicio, rd.fin));
  const lista = clientes.data ?? [];
  const nombres = new Map(lista.map((c) => [c.id, c.nombre_apellido]));
  const act = actividades(lista, [...(contactosMes.data ?? []), ...(contactosHoy.data ?? [])]);
  const actMes = act.filter((a) => a.dia.slice(0, 7) === mes);
  const actHoy = act.filter((a) => a.dia === hoy).sort((a, b) => ((a.hora ?? "") < (b.hora ?? "") ? 1 : -1));
  const nuevosMes = lista.filter((c) => (c.fecha_recoleccion?.slice(0, 7) ?? mesLima(c.created_at)) === mes).length;
  const pendientes = lista
    .filter((c) => c.proxima_accion && c.proxima_accion.slice(0, 10) <= hoy && !CERRADOS.includes((c.estado ?? "").trim()))
    .sort((a, b) => (a.proxima_accion! < b.proxima_accion! ? 1 : -1));
  const cargando = clientes.isLoading ? "…" : null;
  const esMesActual = mes === mesLima(new Date());
  const nombreMes = new Date(`${mes}-15T12:00:00-05:00`).toLocaleDateString("es-PE", { month: "long", year: "numeric", timeZone: "America/Lima" });

  const porDia = Array.from({ length: rm.dias }, (_, i) => ({ dia: i + 1, contactos: 0 }));
  for (const a of actMes) {
    const fila = porDia[Number(a.dia.slice(8, 10)) - 1];
    if (fila) fila.contactos += 1;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold">Resumen</h1>
        <input type="month" aria-label="Mes" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)}
          className="h-11 rounded-lg border bg-card px-3 text-base" />
      </div>
      {clientes.error && <p className="rounded-xl bg-card p-4 text-destructive">{mensajeError(clientes.error)}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Tarjeta titulo="Clientes en tu base" valor={cargando ?? lista.length} destacada to="/clientes" />
        <Tarjeta titulo="Contactos de hoy" valor={cargando ?? actHoy.length} destacada />
        <Tarjeta titulo={esMesActual ? "Contactos del mes" : `Contactos · ${nombreMes}`} valor={cargando ?? actMes.length} />
        <Tarjeta titulo={esMesActual ? "Clientes nuevos del mes" : `Nuevos · ${nombreMes}`} valor={cargando ?? nuevosMes} />
      </div>

      {pendientes.length > 0 && (
        <section className="rounded-2xl border-2 border-gold bg-card p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">Por hacer hoy o atrasados ({pendientes.length})</h2>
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
        <h2 className="mb-3 font-semibold capitalize">Contactos por día · {nombreMes}</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={porDia} margin={{ left: -28, right: 4 }}>
              <XAxis dataKey="dia" tick={{ fontSize: 10 }} interval={2} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v) => [v, "Contactos"]} labelFormatter={(l) => `Día ${l}`} />
              <Bar dataKey="contactos" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Cuenta las fechas de visita y de llamada de tu Airtable y lo que registres en la app.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Contactos de hoy</h2>
        {!clientes.isLoading && actHoy.length === 0 && <p className="rounded-xl bg-card p-4 text-muted-foreground">Aún no hay contactos hoy.</p>}
        {actHoy.map((a) => (
          <Link key={`${a.cliente_id}${a.tipo}`} to={`/clientes/${a.cliente_id}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-card p-4 shadow-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium">{nombres.get(a.cliente_id) ?? "Cliente"}</span>
              <span className="text-sm text-muted-foreground">{a.tipo}</span>
            </span>
            <span className="font-semibold text-primary">{a.hora ? horaLima(a.hora) : ""}</span>
          </Link>
        ))}
      </section>

      {lista.length > 0 && (
        <>
          <Desglose titulo="Por etapa comercial" param="etapa" filas={contar(lista, (c) => c.estado, "Sin etapa")} color={colorEstado} />
          <Desglose titulo="Por estado de llamada" param="llamada" filas={contar(lista, (c) => c.estado_llamada, "Sin estado")} />
          <Desglose titulo="Por distrito" param="distrito" filas={contar(lista, (c) => c.distrito, "Sin distrito")} max={10} />
          <Desglose titulo="Por procedencia" param="procedencia" filas={contar(lista, (c) => c.procedencia, "Sin procedencia")} />
        </>
      )}
    </div>
  );
}
