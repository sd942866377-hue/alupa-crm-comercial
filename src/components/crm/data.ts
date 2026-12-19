import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Cliente = {
  id: string;
  nombre_apellido: string;
  telefono: string;
  correo: string | null;
  direccion: string | null;
  distrito: string | null;
  tipo: string | null;
  estado: string | null;
  estado_llamada: string | null;
  observaciones: string | null;
  maps_url: string | null;
  latitud: number | null;
  longitud: number | null;
  proxima_accion: string | null;
  procedencia: string | null;
  seguimiento: string | null;
  resultado: string | null;
  whatsapp_enviado: boolean;
  fecha_recoleccion: string | null;
  fecha_visita: string | null;
  fecha_llamada: string | null;
  ultima_llamada: string | null;
  fecha_cierre: string | null;
  fotos: Foto[];
  monto_cotizacion: number | null;
  estado_cotizacion: string | null;
  created_at: string;
  vendedor_id?: string | null;
  vendedor?: string | null;
  /** WhatsApp y llamadas hechos (solo viene en la lista de clientes). */
  contactos_seguimiento?: number;
};
export type Foto = { id: string; url: string; mini: string; nombre: string };
export type Contacto = { id: string; cliente_id: string | null; fecha_hora: string; tipo: string; nota: string | null; resultado: string | null; usuario?: string | null };

export const clientesQuery = () =>
  queryOptions({ queryKey: ["clientes"], queryFn: () => api<Cliente[]>("clientes"), staleTime: 60_000 });

export const clienteQuery = (id: string) =>
  queryOptions({ queryKey: ["clientes", id], queryFn: () => api<Cliente>("cliente", { params: { id } }) });

export const contactosClienteQuery = (id: string) =>
  queryOptions({ queryKey: ["contactos", "cliente", id], queryFn: () => api<Contacto[]>("contactos_cliente", { params: { id } }) });

export const contactosRangoQuery = (inicio: string, fin: string) =>
  queryOptions({ queryKey: ["contactos", "rango", inicio, fin], queryFn: () => api<Contacto[]>("contactos_rango", { params: { inicio, fin } }) });

export type Miembro = { id: string; nombre: string; usuario: string | null; telefono: string | null; rol: "jefe" | "supervisor" | "vendedor"; supervisor_id: string | null; activo: boolean; ultimo_ingreso: string | null };
export const equipoQuery = () => queryOptions({ queryKey: ["equipo"], queryFn: () => api<Miembro[]>("equipo"), staleTime: 60_000 });
