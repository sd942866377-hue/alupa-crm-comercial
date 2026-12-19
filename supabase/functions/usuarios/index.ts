// Manejo de usuarios del equipo: crear vendedor/supervisor/jefe y cambiar su clave.
// Solo jefe (toda su empresa) o supervisor (solo vendedores a su cargo).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const DOMINIO_SIN_CORREO = "usuarios.example.com"; // para quien entra con usuario y no tiene correo

function resp(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
const limpio = (v: unknown) => (typeof v === "string" ? v.trim() : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resp(405, { error: "Método no permitido" });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: quien, error: errQuien } = await admin.auth.getUser(token);
    if (errQuien || !quien?.user) return resp(401, { error: "Sesión vencida. Vuelve a ingresar." });

    const { data: yo } = await admin.from("perfiles").select("id, empresa_id, rol, activo, empresas(activo)").eq("id", quien.user.id).maybeSingle();
    // deno-lint-ignore no-explicit-any
    if (!yo || !yo.activo || !(yo as any).empresas?.activo) return resp(403, { error: "Tu usuario no está activo." });
    if (yo.rol !== "jefe" && yo.rol !== "supervisor") return resp(403, { error: "Tu perfil no tiene permiso para esto." });

    const b = await req.json().catch(() => ({}));
    const accion = limpio(b.accion);

    if (accion === "crear") {
      const nombre = limpio(b.nombre);
      const usuario = limpio(b.usuario).toLowerCase();
      const correo = limpio(b.correo).toLowerCase();
      const clave = limpio(b.clave);
      const telefono = limpio(b.telefono) || null;
      let rol = ["jefe", "supervisor", "vendedor"].includes(b.rol) ? b.rol : "vendedor";
      let supervisor_id: string | null = limpio(b.supervisor_id) || null;
      if (nombre.length < 2) return resp(400, { error: "Escribe el nombre." });
      if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return resp(400, { error: "El usuario debe tener de 3 a 40 letras o números, sin espacios." });
      if (clave.length < 8) return resp(400, { error: "La clave debe tener al menos 8 caracteres." });
      if (yo.rol === "supervisor") { if (rol !== "vendedor") return resp(403, { error: "Un supervisor solo puede crear vendedores." }); supervisor_id = yo.id; }
      if (rol !== "vendedor") supervisor_id = null;
      if (supervisor_id) {
        const { data: sup } = await admin.from("perfiles").select("id").eq("id", supervisor_id).eq("empresa_id", yo.empresa_id).eq("rol", "supervisor").maybeSingle();
        if (!sup) return resp(400, { error: "Ese supervisor no existe." });
      }
      const { data: ya } = await admin.from("perfiles").select("id").ilike("usuario", usuario).maybeSingle();
      if (ya) return resp(409, { error: "Ese usuario ya existe. Elige otro." });

      const email = correo || `${usuario}@${DOMINIO_SIN_CORREO}`;
      const { data: nuevo, error: errNuevo } = await admin.auth.admin.createUser({ email, password: clave, email_confirm: true, user_metadata: { nombre } });
      if (errNuevo || !nuevo?.user) return resp(400, { error: "No se pudo crear: " + (errNuevo?.message ?? "error desconocido") });
      const { error: errPerfil } = await admin.from("perfiles").insert({ id: nuevo.user.id, empresa_id: yo.empresa_id, nombre, usuario, telefono, rol, supervisor_id });
      if (errPerfil) { await admin.auth.admin.deleteUser(nuevo.user.id); return resp(400, { error: "No se pudo crear el perfil: " + errPerfil.message }); }
      return resp(200, { id: nuevo.user.id, usuario, correo_de_ingreso: email, rol });
    }

    if (accion === "cambiar_clave") {
      const id = limpio(b.id);
      const clave = limpio(b.clave);
      if (clave.length < 8) return resp(400, { error: "La clave debe tener al menos 8 caracteres." });
      const { data: obj } = await admin.from("perfiles").select("id, empresa_id, rol, supervisor_id").eq("id", id).maybeSingle();
      if (!obj || obj.empresa_id !== yo.empresa_id) return resp(404, { error: "Ese usuario no existe." });
      if (yo.rol === "supervisor" && (obj.supervisor_id !== yo.id || obj.rol !== "vendedor")) return resp(403, { error: "Ese usuario no está a tu cargo." });
      const { error } = await admin.auth.admin.updateUserById(id, { password: clave });
      if (error) return resp(400, { error: "No se pudo cambiar la clave: " + error.message });
      return resp(200, { ok: true });
    }

    return resp(400, { error: "Acción no válida. Usa crear o cambiar_clave." });
  } catch (e) {
    return resp(500, { error: "Error del servidor: " + (e instanceof Error ? e.message : String(e)) });
  }
});
