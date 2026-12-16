import type { Cliente } from "@/components/crm/data";
import { fechaCorta, TZ } from "@/lib/crm";

export function saludo(d = new Date()) {
  const h = Number(d.toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false })) % 24;
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export function primerNombre(nombre: string) {
  const p = nombre.trim().split(/\s+/)[0] ?? "";
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "";
}

export type Plantilla = { id: string; titulo: string; texto: string };

/** Mensajes listos para WhatsApp. Tú los revisas y los envías desde WhatsApp. */
export function plantillas(c: Cliente): Plantilla[] {
  const hola = `${saludo()}${primerNombre(c.nombre_apellido) ? ` ${primerNombre(c.nombre_apellido)}` : ""}`;
  const cuando = c.proxima_accion ? `del ${fechaCorta(c.proxima_accion)}` : "que tenemos pendiente";
  return [
    {
      id: "primer",
      titulo: "Primer contacto",
      texto: `${hola}, le saluda Henry, su asesor de seguridad de Prosegur. Tenemos alarmas con monitoreo las 24 horas y cámaras para proteger su hogar o negocio. ¿Le parece si coordinamos una visita sin costo, hoy o mañana? Puede ver más información en www.henrycurto.es y camaras.henrycurto.es`,
    },
    {
      id: "recordatorio",
      titulo: "Recordatorio de visita",
      texto: `${hola}, le saluda Henry de Prosegur. Le recuerdo nuestra visita ${cuando} para revisar la seguridad de su hogar o negocio. ¿Le queda mejor en la mañana o en la tarde?`,
    },
    {
      id: "seguimiento",
      titulo: "Seguimiento de cotización",
      texto: `${hola}, le saluda Henry de Prosegur. Quería saber si pudo revisar la propuesta para proteger su hogar o negocio. Si tiene alguna duda, con gusto la vemos hoy o mañana. Aquí puede ver el catálogo: catalogo.henrycurto.es`,
    },
    {
      id: "no-contesta",
      titulo: "No contestó la llamada",
      texto: `${hola}, le saluda Henry de Prosegur. Intenté comunicarme con usted para conversar sobre la seguridad de su hogar o negocio. ¿Le parece si le llamo hoy en la tarde o mañana en la mañana?`,
    },
  ];
}
