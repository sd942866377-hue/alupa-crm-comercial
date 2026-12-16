import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Cliente } from "@/components/crm/data";
import type { Actividad } from "@/lib/actividad";
import { horaLima } from "@/lib/crm";

const SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

function moverMes(mes: string, paso: number) {
  const y = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7)) - 1 + paso;
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Calendario de un mes: cuántos contactos hubo cada día y qué tienes agendado. */
export function CalendarioMes({ mes, hoy, actividades, agendados, nombres, dia, onDia, onMes, titulo }: {
  mes: string;
  hoy: string;
  actividades: Actividad[];
  agendados: Cliente[];
  nombres: Map<string, string>;
  dia: string | null;
  onDia: (d: string | null) => void;
  onMes: (m: string) => void;
  titulo: string;
}) {
  const y = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  const diasMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const primero = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // lunes = 0
  const porDia = new Map<string, Actividad[]>();
  for (const a of actividades) porDia.set(a.dia, [...(porDia.get(a.dia) ?? []), a]);
  const agenda = new Map<string, Cliente[]>();
  for (const c of agendados) {
    const d = c.proxima_accion!.slice(0, 10);
    agenda.set(d, [...(agenda.get(d) ?? []), c]);
  }
  const tope = Math.max(1, ...[...porDia.values()].map((l) => l.length));
  const celdas: (string | null)[] = [
    ...Array.from({ length: primero }, () => null),
    ...Array.from({ length: diasMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (celdas.length % 7) celdas.push(null);

  const listaDia = dia ? (porDia.get(dia) ?? []).sort((a, b) => ((a.hora ?? "") < (b.hora ?? "") ? -1 : 1)) : [];
  const agendaDia = dia ? agenda.get(dia) ?? [] : [];
  const nombreDia = dia
    ? new Date(`${dia}T12:00:00-05:00`).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Lima" })
    : "";

  return (
    <section className="rounded-2xl bg-card p-4 shadow-sm">
      <div className="mb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <button type="button" aria-label="Mes anterior" onClick={() => onMes(moverMes(mes, -1))}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-muted active:bg-muted/60">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="truncate text-center font-semibold capitalize">📅 {titulo}</h2>
        <button type="button" aria-label="Mes siguiente" onClick={() => onMes(moverMes(mes, 1))}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-muted active:bg-muted/60">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
        {SEMANA.map((s) => <div key={s} className="py-1">{s}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {celdas.map((d, i) => {
          if (!d) return <div key={`v${i}`} />;
          const n = porDia.get(d)?.length ?? 0;
          const ag = agenda.get(d)?.length ?? 0;
          const elegido = d === dia;
          const esHoy = d === hoy;
          const fondo = elegido ? "var(--primary)" : n ? `color-mix(in oklch, var(--gold) ${20 + (n / tope) * 60}%, transparent)` : undefined;
          return (
            <button key={d} type="button" onClick={() => onDia(elegido ? null : d)}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm ${esHoy && !elegido ? "ring-2 ring-primary" : ""} ${elegido ? "text-primary-foreground" : ""}`}
              style={{ background: fondo }}>
              <span className={n ? "font-bold" : ""}>{Number(d.slice(8))}</span>
              {n > 0 && <span className={`text-[10px] leading-none ${elegido ? "" : "text-primary"}`}>{n}</span>}
              {ag > 0 && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-destructive" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        El número es cuántos contactos hiciste ese día. El punto rojo es un cliente agendado para ese día. Toca un día para ver quiénes.
      </p>

      {dia && (
        <div className="mt-3 border-t pt-3">
          <h3 className="mb-2 font-semibold capitalize">{nombreDia}</h3>
          {listaDia.length === 0 && agendaDia.length === 0 && <p className="text-sm text-muted-foreground">Ese día no hay contactos ni clientes agendados.</p>}
          {agendaDia.length > 0 && (
            <>
              <p className="mb-1 text-xs font-semibold text-destructive">⏰ Agendados ({agendaDia.length})</p>
              <ul className="mb-2 divide-y">
                {agendaDia.map((c) => (
                  <li key={`ag${c.id}`}>
                    <Link to={`/clientes/${c.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{c.nombre_apellido}</span>
                        <span className="text-xs text-muted-foreground">{[c.estado?.trim(), c.distrito].filter(Boolean).join(" · ")}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {listaDia.length > 0 && (
            <>
              <p className="mb-1 text-xs font-semibold text-primary">📞 Contactos ({listaDia.length})</p>
              <ul className="divide-y">
                {listaDia.map((a) => (
                  <li key={`${a.cliente_id}${a.tipo}`}>
                    <Link to={`/clientes/${a.cliente_id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{nombres.get(a.cliente_id) ?? "Cliente"}</span>
                        <span className="text-xs text-muted-foreground">{a.tipo}</span>
                      </span>
                      <span className="text-sm font-semibold text-primary">{a.hora ? horaLima(a.hora) : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
