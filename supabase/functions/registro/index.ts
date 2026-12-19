// Primer ingreso del jefe de una empresa: con el código de alta crea su usuario (sin correo de confirmación)
// y lo deja como jefe. Si la empresa ya tenía clientes cargados sin vendedor, pasan a ser suyos.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const limpio = (v: unknown) => (typeof v === "string" ? v.trim() : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resp(405, { error: "Método no permitido" });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const b = await req.json().catch(() => ({}));
    const codigo = limpio(b.codigo).toUpperCase();
    const nombre = limpio(b.nombre);
    const correo = limpio(b.correo).toLowerCase();
    const clave = limpio(b.clave);
    const telefono = limpio(b.telefono) || null;
    if (!/^[A-Z0-9]{6,12}$/.test(codigo)) return resp(400, { error: "El código no es válido." });
    if (nombre.length < 2) return resp(400, { error: "Escribe tu nombre." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return resp(400, { error: "Escribe un correo válido." });
    if (clave.length < 8) return resp(400, { error: "La clave debe tener al menos 8 caracteres." });

    await new Promise((r) => setTimeout(r, 600)); // frena intentos seguidos
    const { data: emp } = await admin.from("empresas").select("id, activo").eq("codigo_alta", codigo).maybeSingle();
    if (!emp || !emp.activo) return resp(404, { error: "Ese código no existe o ya se usó." });
    const { count } = await admin.from("perfiles").select("id", { count: "exact", head: true }).eq("empresa_id", emp.id).eq("rol", "jefe");
    if ((count ?? 0) > 0) return resp(409, { error: "Esa empresa ya tiene jefe. Pídele tu usuario a él." });

    const { data: nuevo, error } = await admin.auth.admin.createUser({ email: correo, password: clave, email_confirm: true, user_metadata: { nombre } });
    if (error || !nuevo?.user) {
      const m = error?.message ?? "";
      if (/already|registered|exists/i.test(m)) return resp(409, { error: "Ese correo ya tiene cuenta. Entra con tu clave." });
      if (/password/i.test(m)) return resp(400, { error: "Esa clave es muy fácil. Usa una más larga, con letras y números." });
      return resp(400, { error: "No se pudo crear tu cuenta: " + m });
    }
    const uid = nuevo.user.id;
    const { error: e2 } = await admin.from("perfiles").insert({ id: uid, empresa_id: emp.id, nombre, telefono, rol: "jefe" });
    if (e2) { await admin.auth.admin.deleteUser(uid); return resp(400, { error: "No se pudo crear tu perfil: " + e2.message }); }

    // Etapas del embudo, si la empresa aún no las tiene.
    const { count: nEtapas } = await admin.from("etapas").select("id", { count: "exact", head: true }).eq("empresa_id", emp.id);
    if (!nEtapas) {
      const base: [string, number, boolean][] = [
        ["Nuevo", 0, false], ["WhatsApp enviado", 0, false], ["No contesta", 0, false], ["Telp Apagado", 0, false], ["telp ocupado", 0, false],
        ["Llamar nuevamente", 0, false], ["Contactado", 1, false], ["Seguimiento", 1, false], ["Visita agendada", 2, false], ["Visitado", 3, false],
        ["Cotización enviada", 4, false], ["Cierre ganado", 5, false], ["Cliente", 5, false], ["No quiere", 0, true], ["TelpNoExiste", 0, true],
      ];
      await admin.from("etapas").insert(base.map(([n, r, p], i) => ({ empresa_id: emp.id, nombre: n, orden: i, rango: r, perdida: p })));
    }
    await admin.from("clientes").update({ vendedor_id: uid }).eq("empresa_id", emp.id).is("vendedor_id", null);
    await admin.from("empresas").update({ codigo_alta: null }).eq("id", emp.id);
    return resp(200, { ok: true });
  } catch (e) {
    return resp(500, { error: "Error del servidor: " + (e instanceof Error ? e.message : String(e)) });
  }
});
