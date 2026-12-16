// Emoticones solo para mostrar en pantalla. Nunca se guardan en Airtable.
const PROC: Record<string, string> = {
  "Call center": "☎️", "Call alianza": "🤝", "Call marketing": "📣", "Alianza Promart": "🏬",
  "Campo": "🚶", "Referido": "🙋", "Datos": "📊", "Denuncia policial": "🚨",
};
const RES: Record<string, string> = { "Hecha": "✅", "No estaba": "🚪", "Reprogramada": "🔁", "Cancelada": "❌" };
const COT: Record<string, string> = { "Por enviar": "📝", "Enviada": "📤", "Negociando": "💬", "Aceptada": "🎉", "Rechazada": "🚫" };
const TIPO: Record<string, string> = { "Visita": "🏠", "Llamada": "📞", "WhatsApp": "💬" };

export const eProc = (p: string | null | undefined) => (p && PROC[p.trim()]) || "📌";
export const eRes = (r: string | null | undefined) => (r && RES[r]) || "";
export const eCot = (e: string | null | undefined) => (e && COT[e]) || "";
export const eTipo = (t: string | null | undefined) => (t && TIPO[t]) || "•";
/** Texto con su emoticón delante, si tiene uno. */
export const con = (emoji: string, texto: string) => (emoji ? `${emoji} ${texto}` : texto);
