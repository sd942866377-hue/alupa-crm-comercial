// Etapas comerciales de tu Airtable (columna "Etapa comercial").
export const ESTADOS = [
  "Nuevo", "WhatsApp enviado", "Contactado", "Visita agendada", "Visitado", "Cotización enviada",
  "Seguimiento", "Llamar nuevamente", "No contesta", "Telp Apagado", "TelpNoExiste", "telp ocupado ",
  "No quiere", "Cierre ganado", "Cliente",
] as const;
export const ESTADO_INICIAL = "Visitado";
export const TIPOS_CLIENTE = ["Casa", "Negocio", "Departamento", "Colegio", "Otro"] as const;
export const PROCEDENCIAS = ["Call center", "Call alianza", "Call marketing", "Alianza Promart", "Campo", "Referido", "Datos", "Denuncia policial"] as const;
export const TIPOS_CONTACTO = ["Visita", "Llamada", "WhatsApp"] as const;
export const ESTADOS_COTIZACION = ["Por enviar", "Enviada", "Negociando", "Aceptada", "Rechazada"] as const;
export const soles = (n: number) => `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const RESULTADOS_VISITA = ["Hecha", "No estaba", "Reprogramada", "Cancelada"] as const;
export const colorResultado = (r: string | null) =>
  r === "Hecha" ? "var(--estado-cliente)" : r === "No estaba" ? "oklch(0.68 0.15 55)" : r === "Reprogramada" ? "oklch(0.75 0.14 85)" : r === "Cancelada" ? "var(--estado-no)" : "var(--muted-foreground)";
export const DISTRITOS = [
  "Comas", "Los Olivos", "Independencia", "San Martín de Porres", "Carabayllo", "Puente Piedra", "Ventanilla", "Callao",
  "SJL", "Cercado de Lima", "San Miguel", "Pueblo libre", "Lince", "San Luis", "San Borja", "Surco", "Chorrillos",
  "Miraflores", "Ate", "Lurigancho", "Piura", "Ica", "Parcona", "Huánuco", "Tacna", "Trujillo", "Otro",
];
export const TZ = "America/Lima";
export const CENTRO_LIMA_NORTE: [number, number] = [-11.95, -77.06];

const COLOR: Record<string, string> = {
  "Nuevo": "var(--estado-prospecto)",
  "WhatsApp enviado": "oklch(0.6 0.12 180)",
  "Contactado": "var(--estado-interesado)",
  "Visita agendada": "var(--estado-agendada)",
  "Visitado": "oklch(0.55 0.15 300)",
  "Cotización enviada": "oklch(0.5 0.17 275)",
  "Seguimiento": "oklch(0.6 0.13 230)",
  "Llamar nuevamente": "oklch(0.68 0.15 55)",
  "No contesta": "oklch(0.65 0.14 45)",
  "No quiere": "var(--estado-no)",
  "Cierre ganado": "var(--estado-cliente)",
  "Cliente": "var(--estado-cliente)",
};
export const colorEstado = (e: string | null | undefined) => (e && COLOR[e]) || "var(--muted-foreground)";

export function normalizarTelefono(s: string) {
  const d = s.replace(/\D/g, "");
  return d.length === 11 && d.startsWith("519") ? d.slice(2) : d;
}
export const esCelular = (s: string) => /^9\d{8}$/.test(s);
export const telefonoValido = (s: string) => s.length >= 6 && s.length <= 12;

export const diaLima = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
export const mesLima = (d: Date | string) => diaLima(d).slice(0, 7);
export const horaLima = (d: Date | string) =>
  new Date(d).toLocaleTimeString("es-PE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
export const fechaHoraLima = (d: Date | string) =>
  new Date(d).toLocaleString("es-PE", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });

export function rangoDia(dia: string) {
  const inicio = new Date(`${dia}T00:00:00-05:00`);
  return { inicio: inicio.toISOString(), fin: new Date(inicio.getTime() + 86400000).toISOString() };
}
export function rangoMes(mes: string) {
  const y = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    inicio: new Date(`${y}-${pad(m)}-01T00:00:00-05:00`).toISOString(),
    fin: new Date(`${ny}-${pad(nm)}-01T00:00:00-05:00`).toISOString(),
    dias: new Date(Date.UTC(y, m, 0)).getUTCDate(),
  };
}

export function mensajeError(err: unknown) {
  return err instanceof Error && err.message ? err.message : "No se pudo completar. Intenta de nuevo.";
}

export const fechaCorta = (d: string) =>
  new Date(d.length === 10 ? `${d}T12:00:00-05:00` : d).toLocaleDateString("es-PE", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
