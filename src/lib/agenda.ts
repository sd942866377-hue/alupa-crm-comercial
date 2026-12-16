import type { Cliente } from "@/components/crm/data";
import { diaLima, TZ } from "@/lib/crm";

const pad = (n: number) => String(n).padStart(2, "0");

/** Mañana en Lima, como AAAA-MM-DD. */
export function mananaLima() {
  const d = new Date(Date.now() + 86400000);
  return diaLima(d);
}

/** Enlace que abre Google Calendar con el evento listo; el aviso lo pone tu calendario. */
export function enlaceCalendario(c: Cliente, tipo: string, dia: string, hora: string, minutos = 45) {
  const [h, m] = hora.split(":").map(Number);
  const ini = `${dia.replaceAll("-", "")}T${pad(h)}${pad(m)}00`;
  const finMin = h * 60 + m + minutos;
  const fin = `${dia.replaceAll("-", "")}T${pad(Math.floor(finMin / 60) % 24)}${pad(finMin % 60)}00`;
  const detalle = [
    `Cliente: ${c.nombre_apellido}`,
    c.telefono && `Celular: ${c.telefono}`,
    c.distrito && `Distrito: ${c.distrito}`,
    c.direccion && `Dirección: ${c.direccion}`,
    c.observaciones && `Observaciones: ${c.observaciones}`,
    `Ficha en @luP🔍: ${location.origin}/clientes/${c.id}`,
  ].filter(Boolean).join("\n");
  const lugar = [c.direccion, c.distrito].filter(Boolean).join(", ") || c.maps_url || "";
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `${tipo} - ${c.nombre_apellido}`,
    dates: `${ini}/${fin}`,
    ctz: TZ,
    details: detalle,
    location: lugar,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
