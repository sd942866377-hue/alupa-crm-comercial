import type { Cliente, Contacto } from "@/components/crm/data";
import { diaLima } from "@/lib/crm";

export type Actividad = { cliente_id: string; dia: string; tipo: string; hora: string | null };

/** Junta lo que ya está en tu base (fechas de visita y llamada) con lo registrado desde la app. */
export function actividades(clientes: Cliente[], contactos: Contacto[]): Actividad[] {
  const vistos = new Map<string, Actividad>();
  const add = (a: Actividad) => {
    const k = `${a.cliente_id}|${a.dia}|${a.tipo}`;
    const previo = vistos.get(k);
    if (!previo || (!previo.hora && a.hora)) vistos.set(k, a);
  };
  for (const c of clientes) {
    if (c.fecha_visita) add({ cliente_id: c.id, dia: c.fecha_visita.slice(0, 10), tipo: "Visita", hora: null });
    if (c.fecha_llamada) add({ cliente_id: c.id, dia: c.fecha_llamada.slice(0, 10), tipo: "Llamada", hora: null });
    if (c.ultima_llamada) add({ cliente_id: c.id, dia: diaLima(c.ultima_llamada), tipo: "Llamada", hora: c.ultima_llamada });
  }
  for (const k of contactos) {
    if (k.cliente_id) add({ cliente_id: k.cliente_id, dia: diaLima(k.fecha_hora), tipo: k.tipo, hora: k.fecha_hora });
  }
  return [...vistos.values()];
}

export function contar<T>(lista: T[], clave: (x: T) => string | null | undefined, vacio = "Sin dato") {
  const m = new Map<string, number>();
  for (const x of lista) {
    const k = (clave(x) ?? "").trim() || vacio;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export const CERRADOS = ["Cierre ganado", "Cliente", "No quiere", "TelpNoExiste"];

/** Último día en que tuviste contacto con el cliente, según tu base. */
export function ultimoContacto(c: Cliente): string {
  const fechas = [c.fecha_visita, c.fecha_llamada, c.ultima_llamada ? diaLima(c.ultima_llamada) : null, c.fecha_recoleccion, diaLima(c.created_at)]
    .filter((x): x is string => !!x).map((x) => x.slice(0, 10));
  return fechas.sort().at(-1)!;
}

/** Clientes abiertos sin ningún contacto en los últimos `dias` días. */
export function esOlvidado(c: Cliente, hoy: string, dias = 30) {
  if (CERRADOS.includes((c.estado ?? "").trim())) return false;
  if (c.proxima_accion && c.proxima_accion.slice(0, 10) >= hoy) return false;
  const limite = new Date(new Date(`${hoy}T12:00:00-05:00`).getTime() - dias * 86400000).toISOString().slice(0, 10);
  return ultimoContacto(c) < limite;
}

/** Paso del cliente en tu seguimiento, según cuántos WhatsApp o llamadas le hiciste. */
export const PASOS = [
  { id: "por-contactar", titulo: "📋 Por contactar" },
  { id: "1", titulo: "1️⃣ 1 contacto" },
  { id: "2", titulo: "2️⃣ 2 contactos" },
  { id: "3", titulo: "🔁 3 o más" },
  { id: "cerrado", titulo: "✅ Cerrados" },
] as const;

export function pasoDe(c: Cliente): string {
  if (CERRADOS.includes((c.estado ?? "").trim())) return "cerrado";
  const n = c.contactos_seguimiento ?? 0;
  return n <= 0 ? "por-contactar" : n === 1 ? "1" : n === 2 ? "2" : "3";
}

/** Embudo de venta hasta Vendido, según la etapa comercial (avanza solo, nunca retrocede). */
export const EMBUDO = [
  { id: "por-contactar", titulo: "📋 Por contactar" },
  { id: "contactado", titulo: "📞 Contactado" },
  { id: "agendada", titulo: "🗓️ Visita agendada" },
  { id: "visitado", titulo: "🏠 Visitado" },
  { id: "cotizado", titulo: "📝 Cotizado" },
  { id: "vendido", titulo: "🎉 Vendido" },
  { id: "perdido", titulo: "🚫 No quiere" },
] as const;

export function embudoDe(c: Cliente): string {
  const e = (c.estado ?? "").trim();
  if (e === "Cierre ganado" || e === "Cliente") return "vendido";
  if (e === "No quiere" || e === "TelpNoExiste") return "perdido";
  if (e === "Cotización enviada") return "cotizado";
  if (e === "Visitado") return "visitado";
  if (e === "Visita agendada") return "agendada";
  if (e === "Contactado" || e === "Seguimiento" || e === "WhatsApp enviado") return "contactado";
  return (c.contactos_seguimiento ?? 0) > 0 ? "contactado" : "por-contactar";
}
