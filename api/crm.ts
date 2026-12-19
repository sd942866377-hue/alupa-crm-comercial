// Función del servidor: conecta la app con Supabase (base de datos con usuarios, perfiles y reglas por empresa).
// Cada pedido usa la sesión del usuario, así la base solo le deja ver y cambiar lo que le toca según su perfil.
// La llave de Airtable (AIRTABLE_TOKEN) solo se usa para la copia inicial de los clientes.

const SB = "https://mdchipysfgynrxgtetlc.supabase.co";
const SB_KEY = "sb_publishable_THX3hI89S6w-rxwY-MG9YQ_AEbat82t"; // llave pública de la app (no es secreta)
const DOMINIO_SIN_CORREO = "usuarios.example.com";

const env = (k: string) => (globalThis as any).process?.env?.[k] as string | undefined;
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

const txt = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const soloDigitos = (s: string) => s.replace(/\D/g, "");
const hoyLima = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
const ID = /^\d{1,15}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const ESTADOS_COT = ["Por enviar", "Enviada", "Negociando", "Aceptada", "Rechazada"];
const RESULTADOS = ["Hecha", "No estaba", "Reprogramada", "Cancelada"];
const PROCEDENCIAS = ["Call marketing", "Alianza Promart", "Campo", "Referido", "Datos", "Denuncia policial"];

// ---------- Supabase ----------
function errorDe(data: any, status: number) {
  const m = data?.message || data?.msg || data?.error_description || data?.error || "";
  return typeof m === "string" ? m : JSON.stringify(m) || `Error ${status}`;
}

async function pedir(url: string, init: { method?: string; token?: string; body?: unknown; headers?: Record<string, string>; raw?: BodyInit } = {}) {
  let r: Response;
  try {
    r = await fetch(url, {
      method: init.method ?? "GET",
      headers: {
        apikey: SB_KEY,
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        ...(init.raw ? {} : { "Content-Type": "application/json" }),
        ...(init.headers ?? {}),
      },
      body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    });
  } catch {
    throw new HttpError(502, "No se pudo conectar con la base de datos. Intenta de nuevo en un momento.");
  }
  const texto = await r.text();
  let data: any = null;
  try { data = texto ? JSON.parse(texto) : null; } catch { data = texto; }
  if (!r.ok) {
    const m = errorDe(data, r.status);
    if (r.status === 401 || /JWT|jwt|token/.test(m)) throw new HttpError(401, "Sesión vencida. Vuelve a ingresar.");
    throw new HttpError(r.status === 403 ? 403 : 400, m.includes("row-level security") ? "Tu perfil no tiene permiso para esto." : m);
  }
  return { data, headers: r.headers };
}

/** Pedido a las tablas (PostgREST) con la sesión del usuario. */
const db = async (path: string, token: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) =>
  (await pedir(`${SB}/rest/v1/${path}`, { ...init, token })).data;

/** Trae todas las filas en páginas de 1000. */
async function dbTodo(path: string, token: string) {
  const out: any[] = [];
  for (let desde = 0; ; desde += 1000) {
    const parte = await db(path, token, { headers: { Range: `${desde}-${desde + 999}`, "Range-Unit": "items" } });
    out.push(...parte);
    if (parte.length < 1000) return out;
  }
}

const rpc = (fn: string, token: string, args: unknown) => db(`rpc/${fn}`, token, { method: "POST", body: args });

function uidDe(token: string): string {
  try {
    const p = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    if (typeof p.sub === "string" && UUID.test(p.sub)) return p.sub;
  } catch { /* nada */ }
  throw new HttpError(401, "Sesión vencida. Vuelve a ingresar.");
}

async function sesionDesde(grant: "password" | "refresh_token", body: unknown) {
  try {
    const { data } = await pedir(`${SB}/auth/v1/token?grant_type=${grant}`, { method: "POST", body });
    return { a: data.access_token as string, r: data.refresh_token as string };
  } catch (e: any) {
    if (grant === "password") throw new HttpError(401, "Correo o clave incorrectos");
    throw new HttpError(401, "Sesión vencida. Vuelve a ingresar.");
  }
}

// ---------- perfil ----------
type Yo = { id: string; nombre: string; rol: "jefe" | "supervisor" | "vendedor"; empresa_id: string; empresa: string; importar_airtable: boolean };
async function yo(token: string): Promise<Yo> {
  const uid = uidDe(token);
  const filas = await db(`perfiles?id=eq.${uid}&activo=eq.true&select=id,nombre,rol,empresa_id,empresas(nombre,activo,importar_airtable)`, token);
  const p = filas?.[0];
  if (!p || !p.empresas?.activo) throw new HttpError(403, "Tu usuario no está activo. Habla con tu jefe.");
  return { id: p.id, nombre: p.nombre, rol: p.rol, empresa_id: p.empresa_id, empresa: p.empresas.nombre, importar_airtable: !!p.empresas.importar_airtable };
}

// ---------- conversión ----------
const SEL_CLIENTE = "*,vendedor:perfiles!clientes_vendedor_id_fkey(nombre)";
const num = (v: any) => (v === null || v === undefined || v === "" ? null : Number(v));

function aCliente(c: any, fotos: any[] = []) {
  return {
    id: String(c.id),
    nombre_apellido: c.nombre_apellido ?? "",
    telefono: c.telefono ?? "",
    correo: c.correo, direccion: c.direccion, distrito: c.distrito, tipo: c.tipo, estado: c.estado,
    estado_llamada: c.estado_llamada, observaciones: c.observaciones, maps_url: c.maps_url,
    latitud: num(c.latitud), longitud: num(c.longitud),
    proxima_accion: c.proxima_accion, procedencia: c.procedencia, seguimiento: c.seguimiento, resultado: c.resultado,
    whatsapp_enviado: !!c.whatsapp_enviado,
    fecha_recoleccion: c.fecha_recoleccion, fecha_visita: c.fecha_visita, fecha_llamada: c.fecha_llamada,
    ultima_llamada: c.ultima_llamada, fecha_cierre: c.fecha_cierre,
    monto_cotizacion: num(c.monto_cotizacion), estado_cotizacion: c.estado_cotizacion,
    vendedor_id: c.vendedor_id ?? null,
    vendedor: c.vendedor?.nombre ?? null,
    fotos,
    created_at: c.creado,
  };
}

function aContacto(k: any) {
  return { id: String(k.id), cliente_id: k.cliente_id == null ? null : String(k.cliente_id), fecha_hora: k.fecha_hora, tipo: k.tipo, nota: k.nota, resultado: k.resultado, usuario: k.usuario?.nombre ?? null };
}

function coordsDeUrl(u: string | null): [number, number] | null {
  if (!u) return null;
  const m = u.match(/(?:query=|q=|@|ll=)(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || u.match(/(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

function campos(v: any) {
  const tel = soloDigitos(String(v.telefono ?? ""));
  const out: Record<string, unknown> = {
    nombre_apellido: txt(v.nombre_apellido),
    telefono: tel || null,
    correo: txt(v.correo),
    direccion: txt(v.direccion),
    distrito: txt(v.distrito),
    tipo: txt(v.tipo),
    estado: typeof v.estado === "string" && v.estado.trim() ? v.estado : null,
    observaciones: txt(v.observaciones),
  };
  if (PROCEDENCIAS.includes(v.procedencia)) out.procedencia = v.procedencia;
  const lat = Number(v.latitud), lng = Number(v.longitud);
  if (v.latitud != null && v.longitud != null && v.latitud !== "" && v.longitud !== "" && Number.isFinite(lat) && Number.isFinite(lng)) {
    out.latitud = Number(lat.toFixed(6)); out.longitud = Number(lng.toFixed(6));
    out.maps_url = `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
  } else {
    out.maps_url = txt(v.maps_url);
    const c = coordsDeUrl(out.maps_url as string | null);
    out.latitud = c ? c[0] : null; out.longitud = c ? c[1] : null;
  }
  return out;
}

// ---------- fotos (almacén privado "fotos": empresa/cliente/archivo) ----------
async function fotosFirmadas(token: string, filas: any[]) {
  if (!filas.length) return [];
  const { data } = await pedir(`${SB}/storage/v1/object/sign/fotos`, { method: "POST", token, body: { expiresIn: 60 * 60 * 6, paths: filas.map((f) => f.ruta) } });
  const url = new Map<string, string>();
  for (const d of data ?? []) if (d?.signedURL && d?.path) url.set(d.path, `${SB}/storage/v1${d.signedURL}`);
  return filas.filter((f) => url.has(f.ruta)).map((f) => ({ id: String(f.id), url: url.get(f.ruta)!, mini: url.get(f.ruta)!, nombre: f.nombre ?? "foto" }));
}

async function guardarFoto(token: string, empresa: string, clienteId: string, bytes: Uint8Array, tipo: string, nombre: string, airtableId?: string) {
  const ext = tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : "jpg";
  const ruta = `${empresa}/${clienteId}/${crypto.randomUUID()}.${ext}`;
  await pedir(`${SB}/storage/v1/object/fotos/${ruta}`, { method: "POST", token, raw: bytes as any, headers: { "Content-Type": tipo, "x-upsert": "false" } });
  try {
    await db("fotos", token, { method: "POST", body: { cliente_id: Number(clienteId), ruta, nombre, ...(airtableId ? { airtable_id: airtableId } : {}) }, headers: { Prefer: "return=minimal" } });
  } catch (e) {
    await pedir(`${SB}/storage/v1/object/fotos`, { method: "DELETE", token, body: { prefixes: [ruta] } }).catch(() => {});
    throw e;
  }
}

// ---------- embudo ----------
const ANTES_DE_CONTACTO = ["", "Nuevo", "No contesta", "Telp Apagado", "telp ocupado", "Llamar nuevamente"];
function nuevaEtapa(actual: string | null, tipo: string, llamada: string | null): string | null {
  const a = (actual ?? "").trim();
  if (tipo === "WhatsApp") return a === "" || a === "Nuevo" ? "WhatsApp enviado" : null;
  if (tipo === "Llamada" && llamada === "contesto") return [...ANTES_DE_CONTACTO, "WhatsApp enviado"].includes(a) ? "Contactado" : null;
  if (tipo === "Llamada" && llamada === "no_contesto") return a === "" || a === "Nuevo" ? "No contesta" : null;
  return null;
}
const RANGO: Record<string, number> = {
  "": 0, "Nuevo": 0, "No contesta": 0, "Telp Apagado": 0, "telp ocupado": 0, "Llamar nuevamente": 0, "WhatsApp enviado": 0,
  "Contactado": 1, "Seguimiento": 1, "Visita agendada": 2, "Visitado": 3, "Cotización enviada": 4, "Cierre ganado": 5, "Cliente": 5,
};
const PERDIDOS = ["No quiere", "TelpNoExiste"];
function avanzarA(actual: string | null, destino: string): string | null {
  const a = (actual ?? "").trim();
  if (PERDIDOS.includes(a)) return null;
  return (RANGO[a] ?? 0) < RANGO[destino] ? destino : null;
}
function etapaPorVisita(actual: string | null, resultado: string | null): string | null {
  if (!resultado || resultado === "Hecha") return avanzarA(actual, "Visitado");
  if (resultado === "Reprogramada") return avanzarA(actual, "Visita agendada");
  return null;
}

async function unCliente(token: string, id: string) {
  const filas = await db(`clientes?id=eq.${id}&select=${SEL_CLIENTE}`, token);
  if (!filas?.[0]) throw new HttpError(404, "Ese cliente no existe o no está a tu cargo.");
  return filas[0];
}
const patchCliente = (token: string, id: string, cambios: Record<string, unknown>) =>
  db(`clientes?id=eq.${id}`, token, { method: "PATCH", body: cambios, headers: { Prefer: "return=minimal" } });

async function registrarContacto(token: string, cli: any, tipo: string, nota: string | null, resultado?: string | null, reprogramar?: string | null,
  avance?: { llamada: string | null }) {
  await db("contactos", token, { method: "POST", body: { cliente_id: cli.id, tipo, nota, resultado: resultado ?? null }, headers: { Prefer: "return=minimal" } });
  const extra: Record<string, unknown> = {};
  if (reprogramar) extra.proxima_accion = reprogramar;
  else if (cli.proxima_accion && String(cli.proxima_accion).slice(0, 10) <= hoyLima()) extra.proxima_accion = null;
  if (tipo === "Visita") extra.fecha_visita = hoyLima();
  if (tipo === "Llamada") { extra.fecha_llamada = hoyLima(); extra.ultima_llamada = new Date().toISOString(); }
  if (tipo === "WhatsApp") extra.whatsapp_enviado = true;
  let etapa: string | null = null;
  if (avance) {
    etapa = tipo === "Visita" ? etapaPorVisita(cli.estado, resultado ?? null) : nuevaEtapa(cli.estado, tipo, avance.llamada);
    if (etapa) extra.estado = etapa;
    if (tipo === "Llamada" && avance.llamada) {
      extra.resultado = avance.llamada === "contesto" ? "Respondió" : "No contesta";
      const el = (cli.estado_llamada ?? "").trim();
      if (["", "Pendiente", "nuevo", "No contesta"].includes(el)) extra.estado_llamada = avance.llamada === "contesto" ? "Llamado" : "No contesta";
    }
  }
  if (Object.keys(extra).length) await patchCliente(token, String(cli.id), extra);
  return etapa;
}

// ---------- copia desde Airtable ----------
const AT_BASE = "appkesH0lrwUk3PGu", AT_CLI = "tblGjJ6OJnYLFHIQZ", AT_CON = "tblIqBjWdrOoi6QiI";
const F = {
  nombre: "fldtiMehlfkgM2prj", telefono: "flddnxz1NcDUNSQdE", estadoLlamada: "fldWImESFy3QROWDP", ultimaLlamada: "fldolTUv9royppyOZ",
  etapa: "fldV2R65R1u8SuX4e", direccion: "fldI5KgeR0GpTWDTu", distrito: "fld3eYdpQomsUQYAB", tipo: "fld1SEqiXvaOAnaYa",
  observacion: "fldIkcDs5DQk5J9kT", maps: "fldPK7ZnTsORgvw78", waEnviado: "fldiz8QGVZG3UAVua", fechaVisita: "fldISzVOwd3Ex6MEZ",
  fechaLlamada: "fldA3KcRtJGvlr4E8", proximaAccion: "fldHsMjewRLrPhMlM", correo: "fldGUqR6xOpHNLis6", procedencia: "fldMmQUxE8zf1Pa15",
  procedenciaLead: "fld0sF3jDoQwx5Xwj", seguimiento: "fld5fOR7EMwvd1D8k", resultado: "fldaNuMu3v8GWErnh", fechaRecoleccion: "fldzlGfK7FQDwbxKq",
  fechaCierre: "fldi96aj0Qg16WcSu", fotos: "fldnpONFiyHKApeLs", montoCot: "fldIpEOJJlNRdt2kl", estadoCot: "fld6GXcdnr9wdRkEV",
};
const C = { cliente: "fld4SrvGMZxCEPuWk", fecha: "fldwWknrrk8JClKj8", tipo: "fldkCZju210hsDb4x", nota: "fldDNWNNyIARiVi81", resultado: "fldM0bI2aEY2IHP2s" };
const nom = (v: any) => (v && typeof v === "object" ? v.name : v) ?? null;
function procedencia(sel: string | null, lead: string | null): string | null {
  const canon = (v: string | null) => {
    const t = (v ?? "").trim().toLowerCase();
    if (!t) return null;
    if (t === "call center" || t === "call marketing" || t.startsWith("marketing")) return "Call marketing";
    if (t === "call alianza" || t.startsWith("alianza promart") || t.startsWith("alianza. pro")) return "Alianza Promart";
    if (t === "campo" || t === "visita campo" || t === "visita en frío" || t === "visita en frio") return "Campo";
    if (t === "referido") return "Referido";
    if (t === "datos") return "Datos";
    if (t.startsWith("denuncia policial")) return "Denuncia policial";
    return null;
  };
  return canon(lead) ?? canon(sel) ?? (sel?.trim() || null) ?? (lead?.trim() || null);
}
const fecha = (v: any) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

async function airtable(path: string) {
  const token = env("AIRTABLE_TOKEN");
  if (!token) throw new HttpError(503, "Falta la llave de Airtable en Vercel para copiar tus clientes.");
  let r: Response;
  try { r = await fetch(`https://api.airtable.com/v0/${AT_BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } }); }
  catch { throw new HttpError(502, "No se pudo conectar con Airtable. Intenta de nuevo."); }
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(502, `Airtable: ${d?.error?.message ?? d?.error?.type ?? r.statusText}`);
  return d;
}

function deAirtable(r: any, vendedor: string) {
  const f = r.fields ?? {};
  const maps = f[F.maps] ?? null;
  const c = coordsDeUrl(maps);
  const tel = soloDigitos(String(f[F.telefono] ?? ""));
  return {
    airtable_id: r.id, vendedor_id: vendedor,
    nombre_apellido: String(f[F.nombre] ?? "").trim() || "Sin nombre",
    telefono: tel || null, correo: f[F.correo] ?? null, direccion: f[F.direccion] ?? null,
    distrito: nom(f[F.distrito]), tipo: nom(f[F.tipo]), estado: nom(f[F.etapa]), estado_llamada: nom(f[F.estadoLlamada]),
    observaciones: f[F.observacion] ?? null, maps_url: maps, latitud: c ? c[0] : null, longitud: c ? c[1] : null,
    proxima_accion: fecha(f[F.proximaAccion]), procedencia: procedencia(nom(f[F.procedencia]), f[F.procedenciaLead] ?? null),
    seguimiento: nom(f[F.seguimiento]), resultado: nom(f[F.resultado]), whatsapp_enviado: !!f[F.waEnviado],
    fecha_recoleccion: fecha(f[F.fechaRecoleccion]), fecha_visita: fecha(f[F.fechaVisita]), fecha_llamada: fecha(f[F.fechaLlamada]),
    ultima_llamada: typeof f[F.ultimaLlamada] === "string" ? f[F.ultimaLlamada] : null, fecha_cierre: fecha(f[F.fechaCierre]),
    monto_cotizacion: typeof f[F.montoCot] === "number" ? f[F.montoCot] : null, estado_cotizacion: nom(f[F.estadoCot]),
    creado: r.createdTime,
  };
}

/** Copia por partes, para que cada pedido termine rápido. Fases: clientes → contactos → fotos → listo. */
async function importar(token: string, me: Yo, fase: string, offset: string | null) {
  if (me.rol !== "jefe") throw new HttpError(403, "Solo el jefe puede traer los clientes de Airtable.");
  if (!me.importar_airtable) return { fase: "listo", hechos: 0 };
  const q = new URLSearchParams({ pageSize: "100", returnFieldsByFieldId: "true" });
  if (offset) q.set("offset", offset);

  if (fase === "clientes") {
    const d = await airtable(`${AT_CLI}?${q}`);
    const filas = (d.records ?? []).map((r: any) => deAirtable(r, me.id));
    if (filas.length) await db("clientes?on_conflict=airtable_id", token, { method: "POST", body: filas, headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
    return d.offset ? { fase: "clientes", offset: d.offset, hechos: filas.length } : { fase: "contactos", hechos: filas.length };
  }
  if (fase === "contactos") {
    const d = await airtable(`${AT_CON}?${q}`);
    const ids = await dbTodo("clientes?select=id,airtable_id&airtable_id=not.is.null", token);
    const mapa = new Map<string, number>(ids.map((x: any) => [x.airtable_id, x.id]));
    const filas = (d.records ?? []).map((r: any) => {
      const f = r.fields ?? {};
      const cid = mapa.get(((f[C.cliente] ?? []) as string[])[0]);
      if (!cid) return null;
      const tipo = ["Visita", "Llamada", "WhatsApp"].includes(nom(f[C.tipo])) ? nom(f[C.tipo]) : "Visita";
      return { airtable_id: r.id, cliente_id: cid, fecha_hora: f[C.fecha] ?? r.createdTime, tipo, nota: f[C.nota] ?? null, resultado: nom(f[C.resultado]) };
    }).filter(Boolean);
    if (filas.length) await db("contactos?on_conflict=airtable_id", token, { method: "POST", body: filas, headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
    return d.offset ? { fase: "contactos", offset: d.offset, hechos: filas.length } : { fase: "fotos", hechos: filas.length };
  }
  if (fase === "fotos") {
    q.set("pageSize", "10");
    q.set("filterByFormula", "NOT({Fotos}=BLANK())");
    const d = await airtable(`${AT_CLI}?${q}`);
    let hechos = 0;
    for (const r of d.records ?? []) {
      const adj: any[] = r.fields?.[F.fotos] ?? [];
      if (!adj.length) continue;
      const cli = (await db(`clientes?airtable_id=eq.${encodeURIComponent(r.id)}&select=id`, token))?.[0];
      if (!cli) continue;
      const ya = new Set((await db(`fotos?cliente_id=eq.${cli.id}&select=airtable_id`, token)).map((x: any) => x.airtable_id));
      for (const a of adj) {
        if (ya.has(a.id) || !/^image\//.test(a.type ?? "")) continue;
        try {
          const img = await fetch(a.url);
          if (!img.ok) continue;
          const bytes = new Uint8Array(await img.arrayBuffer());
          if (bytes.length > 5_000_000) continue;
          await guardarFoto(token, me.empresa_id, String(cli.id), bytes, a.type, a.filename ?? "foto", a.id);
          hechos++;
        } catch { /* una foto que falle no detiene la copia */ }
      }
    }
    if (d.offset) return { fase: "fotos", offset: d.offset, hechos };
    await db(`empresas?id=eq.${me.empresa_id}`, token, { method: "PATCH", body: { importar_airtable: false, importado_en: new Date().toISOString() }, headers: { Prefer: "return=minimal" } });
    return { fase: "listo", hechos };
  }
  throw new HttpError(400, "Paso no válido");
}

// ---------- servidor ----------
export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const accion = String(req.query?.accion ?? "");
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};
    const metodo = (m: string) => { if (req.method !== m) throw new HttpError(405, "Método no permitido"); };

    if (accion === "login") {
      metodo("POST");
      let correo = String(body.correo ?? "").trim().toLowerCase();
      const clave = String(body.clave ?? "").trim();
      if (!correo || !clave) throw new HttpError(400, "Escribe tu correo y tu clave.");
      if (!correo.includes("@")) correo = `${correo}@${DOMINIO_SIN_CORREO}`;
      try {
        return res.status(200).json(await sesionDesde("password", { email: correo, password: clave }));
      } catch (e) {
        await new Promise((r) => setTimeout(r, 800));
        throw e;
      }
    }
    if (accion === "refrescar") {
      metodo("POST");
      const r = String(body.r ?? "");
      if (!r) throw new HttpError(401, "Sesión vencida. Vuelve a ingresar.");
      return res.status(200).json(await sesionDesde("refresh_token", { refresh_token: r }));
    }
    if (accion === "registro") {
      metodo("POST");
      const { data } = await pedir(`${SB}/functions/v1/registro`, { method: "POST", body: { codigo: body.codigo, nombre: body.nombre, correo: body.correo, clave: body.clave, telefono: body.telefono } });
      if (!data?.ok) throw new HttpError(400, "No se pudo crear tu cuenta.");
      return res.status(200).json(await sesionDesde("password", { email: String(body.correo ?? "").trim().toLowerCase(), password: String(body.clave ?? "").trim() }));
    }

    const token = String(req.headers?.authorization ?? "").replace(/^Bearer\s+/i, "");
    if (!token) throw new HttpError(401, "Sesión vencida. Vuelve a ingresar.");
    const id = String(req.query?.id ?? "");
    const conId = () => { if (!ID.test(id)) throw new HttpError(400, "Cliente no válido"); return id; };

    switch (accion) {
      case "yo": {
        const me = await yo(token);
        rpc("registrar_ingreso", token, {}).catch(() => {});
        return res.status(200).json(me);
      }
      case "clientes": {
        const filas = await dbTodo(`clientes?select=${SEL_CLIENTE},contactos(tipo)&order=creado.desc`, token);
        return res.status(200).json(filas.map((c: any) => {
          const out: any = aCliente(c);
          let n = (c.contactos ?? []).filter((k: any) => k.tipo === "WhatsApp" || k.tipo === "Llamada").length;
          if (n === 0 && (c.whatsapp_enviado || c.fecha_llamada || c.ultima_llamada)) n = 1;
          out.contactos_seguimiento = n;
          return out;
        }));
      }
      case "cliente": {
        const c = await unCliente(token, conId());
        const fotos = await db(`fotos?cliente_id=eq.${id}&select=id,ruta,nombre&order=creado.asc`, token);
        return res.status(200).json(aCliente(c, await fotosFirmadas(token, fotos)));
      }
      case "crear": {
        metodo("POST");
        if (!txt(body.nombre_apellido)) throw new HttpError(400, "Falta el nombre");
        const me = await yo(token);
        const nuevo = (await db(`clientes?select=${SEL_CLIENTE}`, token, { method: "POST", body: { ...campos(body), vendedor_id: me.id }, headers: { Prefer: "return=representation" } }))[0];
        await registrarContacto(token, nuevo, "Visita", "Registro del cliente desde la app");
        return res.status(200).json({ id: String(nuevo.id) });
      }
      case "editar": {
        metodo("PATCH");
        const antes = await unCliente(token, conId());
        const ea = (antes.estado ?? "").trim(), en = String(body.estado ?? "").trim();
        const tipoPorEtapa: Record<string, string> = {
          "WhatsApp enviado": "WhatsApp", "Contactado": "Llamada", "Seguimiento": "Llamada", "Llamar nuevamente": "Llamada",
          "No contesta": "Llamada", "Telp Apagado": "Llamada", "telp ocupado": "Llamada", "Visitado": "Visita",
        };
        const tipoE = en && en !== ea ? tipoPorEtapa[en] : undefined;
        if (tipoE) {
          const oa = (antes.observaciones ?? "").trim(), on = String(body.observaciones ?? "").trim();
          const agregado = on && on !== oa ? (on.startsWith(oa) ? on.slice(oa.length).trim() : on) : "";
          await registrarContacto(token, antes, tipoE, `Anotado al editar: ${en}${agregado ? `. ${agregado.slice(0, 500)}` : ""}`);
          if (tipoE === "Llamada") {
            const contesto = ["Contactado", "Seguimiento", "Llamar nuevamente"].includes(en);
            const el = (antes.estado_llamada ?? "").trim();
            await patchCliente(token, id, {
              resultado: en === "Telp Apagado" ? "Teléfono apagado" : en === "telp ocupado" ? "telp ocupado " : contesto ? "Respondió" : "No contesta",
              ...(["", "Pendiente", "nuevo", "No contesta"].includes(el) ? { estado_llamada: contesto ? "Llamado" : "No contesta" } : {}),
            });
          }
        }
        const cambios = campos(body);
        if (typeof body.vendedor_id === "string" && (UUID.test(body.vendedor_id) || body.vendedor_id === "")) cambios.vendedor_id = body.vendedor_id || null;
        await patchCliente(token, id, cambios);
        return res.status(200).json({ ok: true, contacto: tipoE ?? null });
      }
      case "eliminar": {
        metodo("DELETE");
        conId();
        const fotos = await db(`fotos?cliente_id=eq.${id}&select=ruta`, token);
        const borrados = await db(`clientes?id=eq.${id}`, token, { method: "DELETE", headers: { Prefer: "return=representation" } });
        if (!borrados?.length) throw new HttpError(403, "Tu perfil no puede borrar este cliente.");
        if (fotos.length) await pedir(`${SB}/storage/v1/object/fotos`, { method: "DELETE", token, body: { prefixes: fotos.map((f: any) => f.ruta) } }).catch(() => {});
        return res.status(200).json({ ok: true });
      }
      case "agendar": {
        metodo("PATCH");
        const fechaA = String(body.fecha ?? "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaA)) throw new HttpError(400, "Fecha no válida");
        const cli = await unCliente(token, conId());
        const etapa = avanzarA(cli.estado, "Visita agendada");
        await patchCliente(token, id, { proxima_accion: fechaA, ...(etapa ? { estado: etapa } : {}) });
        return res.status(200).json({ ok: true, etapa });
      }
      case "cotizacion": {
        metodo("PATCH");
        const monto = body.monto === null || body.monto === "" || body.monto === undefined ? null : Number(body.monto);
        if (monto !== null && (!Number.isFinite(monto) || monto < 0 || monto > 10_000_000)) throw new HttpError(400, "Monto no válido");
        const estado = ESTADOS_COT.includes(body.estado) ? body.estado : null;
        const cli = await unCliente(token, conId());
        const cambios: Record<string, unknown> = { monto_cotizacion: monto === null ? null : Math.round(monto * 100) / 100, estado_cotizacion: estado };
        let etapa: string | null = null;
        if (estado === "Aceptada") {
          if (!["Cierre ganado", "Cliente"].includes((cli.estado ?? "").trim())) { etapa = "Cierre ganado"; cambios.estado = etapa; cambios.fecha_cierre = hoyLima(); }
        } else if (monto !== null || (estado && estado !== "Por enviar" && estado !== "Rechazada")) {
          etapa = avanzarA(cli.estado, "Cotización enviada");
          if (etapa) cambios.estado = etapa;
        }
        await patchCliente(token, id, cambios);
        return res.status(200).json({ ok: true, etapa });
      }
      case "no_quiere": {
        metodo("PATCH");
        const motivo = txt(body.motivo);
        const cli = await unCliente(token, conId());
        const obs = motivo ? [cli.observaciones, `No quiere la oferta (${hoyLima()}): ${motivo}`].filter(Boolean).join("\n") : null;
        await patchCliente(token, id, { estado: "No quiere", fecha_cierre: hoyLima(), ...(obs ? { observaciones: obs } : {}) });
        return res.status(200).json({ ok: true, etapa: "No quiere" });
      }
      case "vendido": {
        metodo("PATCH");
        await unCliente(token, conId());
        await patchCliente(token, id, { estado: "Cierre ganado", fecha_cierre: hoyLima() });
        return res.status(200).json({ ok: true, etapa: "Cierre ganado" });
      }
      case "foto_subir": {
        metodo("POST");
        conId();
        const tipoImg = String(body.contentType ?? "");
        const archivo = String(body.file ?? "");
        if (!["image/jpeg", "image/png", "image/webp"].includes(tipoImg)) throw new HttpError(400, "Solo se pueden subir fotos");
        if (!archivo || archivo.length > 4_000_000 || !/^[A-Za-z0-9+/=]+$/.test(archivo)) throw new HttpError(400, "La foto es muy grande o no es válida");
        const nombre = String(body.filename ?? "foto.jpg").replace(/[^\w.\- ]/g, "").slice(0, 80) || "foto.jpg";
        const me = await yo(token);
        await unCliente(token, id);
        await guardarFoto(token, me.empresa_id, id, new Uint8Array(Buffer.from(archivo, "base64")), tipoImg, nombre);
        return res.status(200).json({ ok: true });
      }
      case "foto_quitar": {
        metodo("DELETE");
        conId();
        const foto = String(req.query?.foto ?? "");
        if (!ID.test(foto)) throw new HttpError(400, "Foto no válida");
        const fila = (await db(`fotos?id=eq.${foto}&cliente_id=eq.${id}`, token, { method: "DELETE", headers: { Prefer: "return=representation" } }))?.[0];
        if (!fila) throw new HttpError(404, "Esa foto ya no existe.");
        await pedir(`${SB}/storage/v1/object/fotos`, { method: "DELETE", token, body: { prefixes: [fila.ruta] } }).catch(() => {});
        return res.status(200).json({ ok: true });
      }
      case "contactos_cliente": {
        conId();
        const filas = await db(`contactos?cliente_id=eq.${id}&select=*,usuario:perfiles!contactos_usuario_id_fkey(nombre)&order=fecha_hora.desc`, token);
        return res.status(200).json(filas.map(aContacto));
      }
      case "contactos_rango": {
        const inicio = String(req.query?.inicio ?? ""), fin = String(req.query?.fin ?? "");
        if (!ISO.test(inicio) || !ISO.test(fin)) throw new HttpError(400, "Fechas no válidas");
        const filas = await dbTodo(`contactos?fecha_hora=gte.${encodeURIComponent(inicio)}&fecha_hora=lt.${encodeURIComponent(fin)}&select=*,usuario:perfiles!contactos_usuario_id_fkey(nombre)&order=fecha_hora.desc`, token);
        return res.status(200).json(filas.map(aContacto));
      }
      case "contacto_crear": {
        metodo("POST");
        const cid = String(body.cliente_id ?? "");
        if (!ID.test(cid)) throw new HttpError(400, "Cliente no válido");
        const tipo = ["Visita", "Llamada", "WhatsApp"].includes(body.tipo) ? body.tipo : "Visita";
        const cli = await unCliente(token, cid);
        const resultado = tipo === "Visita" && RESULTADOS.includes(body.resultado) ? body.resultado : null;
        const rep = String(body.reprogramar ?? "");
        const reprogramar = resultado === "Reprogramada" && /^\d{4}-\d{2}-\d{2}$/.test(rep) ? rep : null;
        const llamada = tipo === "Llamada" && ["contesto", "no_contesto"].includes(body.llamada) ? String(body.llamada) : null;
        const etapa = await registrarContacto(token, cli, tipo, txt(body.nota), resultado, reprogramar, { llamada });
        return res.status(200).json({ ok: true, etapa });
      }
      // ----- equipo -----
      case "equipo": {
        const filas = await db("perfiles?select=id,nombre,usuario,telefono,rol,supervisor_id,activo,ultimo_ingreso&order=nombre.asc", token);
        return res.status(200).json(filas);
      }
      case "equipo_resumen": {
        return res.status(200).json(await rpc("resumen_equipo", token, {}));
      }
      case "usuario_crear":
      case "usuario_clave": {
        metodo("POST");
        const { data } = await pedir(`${SB}/functions/v1/usuarios`, { method: "POST", token, body: { ...body, accion: accion === "usuario_crear" ? "crear" : "cambiar_clave" } });
        return res.status(200).json(data);
      }
      case "usuario_editar": {
        metodo("PATCH");
        if (!UUID.test(id)) throw new HttpError(400, "Usuario no válido");
        const cambios: Record<string, unknown> = {};
        if (typeof body.activo === "boolean") cambios.activo = body.activo;
        if (["jefe", "supervisor", "vendedor"].includes(body.rol)) cambios.rol = body.rol;
        if (body.supervisor_id === null || (typeof body.supervisor_id === "string" && UUID.test(body.supervisor_id))) cambios.supervisor_id = body.supervisor_id;
        if (txt(body.nombre)) cambios.nombre = txt(body.nombre);
        const filas = await db(`perfiles?id=eq.${id}`, token, { method: "PATCH", body: cambios, headers: { Prefer: "return=representation" } });
        if (!filas?.length) throw new HttpError(403, "Ese usuario no está a tu cargo.");
        return res.status(200).json({ ok: true });
      }
      case "asignar": {
        metodo("POST");
        const ids = Array.isArray(body.clientes) ? body.clientes.map(String).filter((x: string) => ID.test(x)).map(Number) : [];
        const v = body.vendedor_id === null || body.vendedor_id === "" ? null : String(body.vendedor_id);
        if (!ids.length) throw new HttpError(400, "Elige al menos un cliente.");
        if (v !== null && !UUID.test(v)) throw new HttpError(400, "Vendedor no válido");
        const n = await rpc("asignar_clientes", token, { p_clientes: ids, p_vendedor: v });
        return res.status(200).json({ ok: true, asignados: n });
      }
      case "importar": {
        metodo("POST");
        const me = await yo(token);
        const fase = ["clientes", "contactos", "fotos"].includes(body.fase) ? body.fase : "clientes";
        return res.status(200).json(await importar(token, me, fase, typeof body.offset === "string" && body.offset ? body.offset : null));
      }
      default:
        throw new HttpError(404, "Acción no encontrada");
    }
  } catch (e: any) {
    const status = e instanceof HttpError ? e.status : 500;
    return res.status(status).json({ error: e?.message ?? "Error inesperado" });
  }
}
