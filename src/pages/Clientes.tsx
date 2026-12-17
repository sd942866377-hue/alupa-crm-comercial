import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { EstadoBadge } from "@/components/crm/EstadoBadge";
import { clientesQuery, type Cliente } from "@/components/crm/data";
import { colorEstado, diaLima, ESTADOS, mensajeError, PROCEDENCIAS } from "@/lib/crm";
import { CERRADOS, EMBUDO, embudoDe, esOlvidado, pasoDe, PASOS, ultimoContacto } from "@/lib/actividad";
import { eProc } from "@/lib/emojis";

const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const val = (v: string | null, vacio: string) => (v ?? "").trim() || vacio;

const FILTROS: { param: string; titulo: string; valor: (c: Cliente) => string }[] = [
  { param: "etapa", titulo: "Etapa", valor: (c) => val(c.estado, "Sin etapa") },
  { param: "llamada", titulo: "Llamada", valor: (c) => val(c.estado_llamada, "Sin estado") },
  { param: "distrito", titulo: "Distrito", valor: (c) => val(c.distrito, "Sin distrito") },
  { param: "procedencia", titulo: "Procedencia", valor: (c) => val(c.procedencia, "Sin procedencia") },
  { param: "cotizacion", titulo: "Cotización", valor: (c) => val(c.estado_cotizacion, "Sin cotización") },
];

const POR_PAGINA = 15;

export default function Clientes() {
  const { data, isLoading, error } = useQuery(clientesQuery());
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [pagina, setPagina] = useState(1);
  const t = sinTildes(q.trim());
  const hoy = diaLima(new Date());
  const activos = FILTROS.filter((f) => params.get(f.param));
  const pendientes = params.get("pendientes") === "1";
  const olvidados = params.get("olvidados") === "1";
  const quitar = (p: string) => { const n = new URLSearchParams(params); n.delete(p); setParams(n, { replace: true }); };
  // Al elegir una procedencia se muestran primero los que te faltan contactar.
  const ponerProc = (p: string) => {
    const n = new URLSearchParams(params);
    if (p && n.get("procedencia") !== p) { n.set("procedencia", p); n.set("paso", "por-contactar"); }
    else { n.delete("procedencia"); n.delete("paso"); }
    setParams(n, { replace: true });
  };
  const paso = params.get("paso") ?? "";
  const ponerPaso = (p: string) => { const n = new URLSearchParams(params); if (p && n.get("paso") !== p) n.set("paso", p); else n.delete("paso"); setParams(n, { replace: true }); };
  const ponerEtapa = (e: string) => { const n = new URLSearchParams(params); if (e) n.set("etapa", e); else n.delete("etapa"); setParams(n, { replace: true }); };

  const base = (data ?? []).filter((c) =>
    activos.every((f) => f.valor(c) === params.get(f.param)) &&
    (!olvidados || esOlvidado(c, hoy)) &&
    (!pendientes || (!!c.proxima_accion && c.proxima_accion.slice(0, 10) <= hoy && !CERRADOS.includes((c.estado ?? "").trim()))) &&
    (!t || [c.nombre_apellido, c.telefono, c.distrito ?? "", c.direccion ?? "", c.observaciones ?? ""].some((x) => sinTildes(x).includes(t))));
  const embudo = params.get("embudo") ?? "";
  const ponerEmbudo = (p: string) => { const n = new URLSearchParams(params); if (p && n.get("embudo") !== p) n.set("embudo", p); else n.delete("embudo"); setParams(n, { replace: true }); };
  const lista = base.filter((c) => (!paso || pasoDe(c) === paso) && (!embudo || embudoDe(c) === embudo));
  const cuentaEmbudo = (id: string) => base.filter((c) => embudoDe(c) === id).length;
  const cuentaPaso = (id: string) => base.filter((c) => pasoDe(c) === id).length;

  const claveFiltro = `${q}|${params.toString()}`;
  useEffect(() => { setPagina(1); }, [claveFiltro]);
  const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pag = Math.min(pagina, totalPaginas);
  const visibles = lista.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA);
  const ir = (n: number) => { setPagina(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const paginador = lista.length > POR_PAGINA && (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
      <button onClick={() => ir(pag - 1)} disabled={pag <= 1} aria-label="Página anterior"
        className="flex h-11 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium disabled:opacity-40">
        <ChevronLeft className="h-5 w-5" /> Anterior
      </button>
      <span className="text-center text-sm font-medium">Página {pag} de {totalPaginas}</span>
      <button onClick={() => ir(pag + 1)} disabled={pag >= totalPaginas} aria-label="Página siguiente"
        className="flex h-11 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-40">
        Siguiente <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">👥 Clientes</h1>
      <div className="relative">
        <Search className="absolute left-3 top-3.5 h-5 w-5 text-muted-foreground" />
        <Input aria-label="Buscar" placeholder="Buscar nombre, teléfono, distrito u observación" className="h-12 pl-10 text-base" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {["", ...ESTADOS, "Sin etapa"].map((e) => (
          <button key={e} onClick={() => ponerEtapa(e.trim())}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${(params.get("etapa") ?? "") === e.trim() ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            {e.trim() || "Todos"}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">🧭 Procedencia</p>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {["", ...PROCEDENCIAS].map((p) => (
            <button key={p || "todas"} onClick={() => ponerProc(p)}
              className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${(params.get("procedencia") ?? "") === p ? "border-gold bg-gold text-gold-foreground" : "bg-card"}`}>
              {p ? `${eProc(p)} ${p}` : "Todas"}{p && data ? (() => {
                const de = data.filter((c) => (c.procedencia ?? "").trim() === p);
                return ` ${de.filter((c) => pasoDe(c) === "por-contactar").length}/${de.length}`;
              })() : ""}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 flex items-center justify-between text-xs font-semibold text-muted-foreground">🎯 Embudo hasta Vendido (avanza solo)<Link to="/cierres" className="text-sm text-primary underline">🏁 Ver cierres</Link></p>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {EMBUDO.map((x) => (
            <button key={x.id} onClick={() => ponerEmbudo(x.id)}
              className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${embudo === x.id ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
              {x.titulo} ({data ? cuentaEmbudo(x.id) : "…"})
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">🚦 Seguimiento (en la procedencia de arriba: faltan / total)</p>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {PASOS.map((x) => (
            <button key={x.id} onClick={() => ponerPaso(x.id)}
              className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${paso === x.id ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
              {x.titulo} ({data ? cuentaPaso(x.id) : "…"})
            </button>
          ))}
        </div>
      </div>
      {(activos.some((f) => f.param !== "etapa" && f.param !== "procedencia") || pendientes || olvidados) && (
        <div className="flex flex-wrap gap-2">
          {activos.filter((f) => f.param !== "etapa" && f.param !== "procedencia").map((f) => (
            <button key={f.param} onClick={() => quitar(f.param)} className="flex h-9 items-center gap-1 rounded-full bg-gold px-3 text-sm font-medium text-gold-foreground">
              {f.titulo}: {params.get(f.param)} <X className="h-4 w-4" />
            </button>
          ))}
          {olvidados && (
            <button onClick={() => quitar("olvidados")} className="flex h-9 items-center gap-1 rounded-full bg-gold px-3 text-sm font-medium text-gold-foreground">
              😴 Olvidados (más de 30 días) <X className="h-4 w-4" />
            </button>
          )}
          {pendientes && (
            <button onClick={() => quitar("pendientes")} className="flex h-9 items-center gap-1 rounded-full bg-gold px-3 text-sm font-medium text-gold-foreground">
              Por hacer <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      {data && params.get("procedencia") && (
        <div className="rounded-xl bg-card p-3 text-sm shadow-sm">
          {eProc(params.get("procedencia")!)} <b>{params.get("procedencia")}</b>: te faltan contactar <b>{cuentaPaso("por-contactar")}</b> de {base.length}.
          {paso && <button onClick={() => ponerPaso(paso)} className="ml-2 font-semibold text-primary underline">Ver todos</button>}
        </div>
      )}
      {isLoading && <p className="text-muted-foreground">Cargando tus clientes de Airtable…</p>}
      {error && <p className="rounded-xl bg-card p-4 text-destructive">{mensajeError(error)}</p>}
      {data && lista.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Viendo {(pag - 1) * POR_PAGINA + 1} a {Math.min(pag * POR_PAGINA, lista.length)} de {lista.length} clientes
          {lista.length !== data.length && ` (de ${data.length} en tu base)`}
        </p>
      )}
      {paginador}
      {data && lista.length === 0 && (
        <div className="rounded-xl bg-card p-6 text-center text-muted-foreground">
          {data.length === 0 ? <>Aún no tienes clientes. <Link to="/nuevo" className="font-semibold text-primary underline">Agrega el primero</Link></> : "Sin resultados."}
        </div>
      )}
      <ul className="space-y-2">
        {visibles.map((c) => (
          <li key={c.id}>
            <Link to={`/clientes/${c.id}`} className="block rounded-xl border-l-4 bg-card p-4 shadow-sm" style={{ borderLeftColor: colorEstado(c.estado) }}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <span className="truncate text-lg font-semibold">{c.nombre_apellido || "Sin nombre"}</span>
                <EstadoBadge estado={c.estado} />
              </div>
              <div className="mt-1 text-sm text-muted-foreground">{[c.telefono, c.distrito, c.tipo, c.estado_llamada?.trim()].filter(Boolean).join(" · ")}</div>
              <div className="mt-1 text-xs font-semibold">{EMBUDO.find((x) => x.id === embudoDe(c))?.titulo} · {PASOS.find((x) => x.id === pasoDe(c))?.titulo}</div>
              {olvidados && <div className="mt-1 text-xs font-semibold text-destructive">Último contacto: {new Date(`${ultimoContacto(c)}T12:00:00-05:00`).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Lima" })}</div>}
              {c.observaciones && <div className="mt-1 line-clamp-2 text-sm">{c.observaciones}</div>}
            </Link>
          </li>
        ))}
      </ul>
      {paginador}
    </div>
  );
}
