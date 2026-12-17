import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { clientesQuery, type Cliente } from "@/components/crm/data";
import { diaLima, fechaCorta, mensajeError, mesLima, soles } from "@/lib/crm";
import { eProc } from "@/lib/emojis";

const VENDIDO = ["Cierre ganado", "Cliente"];
const NO_QUIERE = ["No quiere", "TelpNoExiste"];
const tipoCierre = (c: Cliente) => {
  const e = (c.estado ?? "").trim();
  return VENDIDO.includes(e) ? "vendido" : NO_QUIERE.includes(e) ? "no" : null;
};
const fechaDe = (c: Cliente) => (c.fecha_cierre ? String(c.fecha_cierre).slice(0, 10) : "");

/** Lista de clientes que terminaron el embudo: vendidos y los que no quieren la oferta. */
export default function Cierres() {
  const { data, isLoading, error } = useQuery(clientesQuery());
  const [ver, setVer] = useState<"todos" | "vendido" | "no">("todos");
  const [soloMes, setSoloMes] = useState(true);
  const mes = mesLima(new Date());
  const nombreMes = new Date(`${mes}-15T12:00:00-05:00`).toLocaleDateString("es-PE", { month: "long", year: "numeric", timeZone: "America/Lima" });

  const cerrados = (data ?? []).filter((c) => tipoCierre(c) && (!soloMes || fechaDe(c).startsWith(mes)));
  const vendidos = cerrados.filter((c) => tipoCierre(c) === "vendido");
  const noQuieren = cerrados.filter((c) => tipoCierre(c) === "no");
  const lista = (ver === "todos" ? cerrados : ver === "vendido" ? vendidos : noQuieren)
    .slice().sort((a, b) => (fechaDe(a) < fechaDe(b) ? 1 : -1));
  const totalVendido = vendidos.reduce((s, c) => s + (c.monto_cotizacion ?? 0), 0);
  const chip = (activo: boolean) => `h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${activo ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">🏁 Cierres del embudo</h1>
      <div className="flex gap-2">
        <button className={chip(soloMes)} onClick={() => setSoloMes(true)}>📅 <span className="capitalize">{nombreMes}</span></button>
        <button className={chip(!soloMes)} onClick={() => setSoloMes(false)}>🗂️ Todo</button>
      </div>
      {isLoading && <p className="text-muted-foreground">Cargando tus clientes de Airtable…</p>}
      {error && <p className="rounded-xl bg-card p-4 text-destructive">{mensajeError(error)}</p>}
      {data && (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setVer(ver === "vendido" ? "todos" : "vendido")} className={`rounded-2xl bg-card p-4 text-left shadow-sm ${ver === "vendido" ? "ring-2 ring-primary" : ""}`}>
            <span className="block text-3xl font-bold">{vendidos.length}</span>
            <span className="block font-semibold">🎉 Vendidos</span>
            {totalVendido > 0 && <span className="block text-sm text-muted-foreground">{soles(totalVendido)} cotizado</span>}
          </button>
          <button onClick={() => setVer(ver === "no" ? "todos" : "no")} className={`rounded-2xl bg-card p-4 text-left shadow-sm ${ver === "no" ? "ring-2 ring-primary" : ""}`}>
            <span className="block text-3xl font-bold">{noQuieren.length}</span>
            <span className="block font-semibold">🙅 No quieren</span>
          </button>
        </div>
      )}
      {data && lista.length === 0 && (
        <div className="rounded-xl bg-card p-6 text-center text-muted-foreground">
          {soloMes ? "Aún no tienes cierres este mes." : "Aún no tienes cierres."} Se anotan con los botones 🎉 Vendido o 🙅 No quiere de la ficha del cliente.
        </div>
      )}
      <ul className="space-y-2">
        {lista.map((c) => {
          const vendido = tipoCierre(c) === "vendido";
          return (
            <li key={c.id}>
              <Link to={`/clientes/${c.id}`} className="block rounded-xl border-l-4 bg-card p-4 shadow-sm" style={{ borderLeftColor: vendido ? "var(--estado-cliente)" : "var(--estado-no)" }}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <span className="truncate text-lg font-semibold">{c.nombre_apellido || "Sin nombre"}</span>
                  <span className="text-sm font-semibold">{vendido ? "🎉 Vendido" : "🙅 No quiere"}</span>
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  {[c.telefono, c.distrito, c.procedencia ? `${eProc(c.procedencia)} ${c.procedencia}` : null].filter(Boolean).join(" · ")}
                </div>
                <div className="mt-1 text-xs font-semibold">
                  {fechaDe(c) ? `Cerrado el ${fechaCorta(fechaDe(c))}` : "Sin fecha de cierre"}
                  {vendido && c.monto_cotizacion != null ? ` · ${soles(c.monto_cotizacion)}` : ""}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Hoy: {fechaCorta(diaLima(new Date()))}. Los cierres ya no cuentan en tus pendientes.</p>
    </div>
  );
}
