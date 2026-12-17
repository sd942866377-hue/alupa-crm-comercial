// Función del servidor: conecta la app con Airtable. La llave de Airtable solo vive aquí (variable de entorno).
import { createHmac, timingSafeEqual } from "node:crypto";

const BASE = "appkesH0lrwUk3PGu";
const T_CLI = "tblGjJ6OJnYLFHIQZ"; // CRM de clientes
const T_CON = "tblIqBjWdrOoi6QiI"; // Contactos
const T_CLAVE = "tblOf7GooatrA4fVY"; // Clave de la app (para cambiarla si se olvida)
const F_CLAVE_NUEVA = "fldgAbYNp0db4VQNh";

const F = {
  nombre: "fldtiMehlfkgM2prj",
  telefono: "flddnxz1NcDUNSQdE",
  estadoLlamada: "fldWImESFy3QROWDP",
  ultimaLlamada: "fldolTUv9royppyOZ",
  whatsapp: "fldpO2GRZ0o7kC100",
  etapa: "fldV2R65R1u8SuX4e",
  direccion: "fldI5KgeR0GpTWDTu",
  distrito: "fld3eYdpQomsUQYAB",
  tipo: "fld1SEqiXvaOAnaYa",
  observacion: "fldIkcDs5DQk5J9kT",
  maps: "fldPK7ZnTsORgvw78",
  waEnviado: "fldiz8QGVZG3UAVua",
  fechaVisita: "fldISzVOwd3Ex6MEZ",
  fechaLlamada: "fldA3KcRtJGvlr4E8",
  proximaAccion: "fldHsMjewRLrPhMlM",
  correo: "fldGUqR6xOpHNLis6",
  contactos: "fldDsHIR9tflxHnlM",
  procedencia: "fldMmQUxE8zf1Pa15",
  procedenciaLead: "fld0sF3jDoQwx5Xwj",
  seguimiento: "fld5fOR7EMwvd1D8k",
  resultado: "fldaNuMu3v8GWErnh",
  waBusiness: "fld5WbaZNhijP50Bt",
  fechaRecoleccion: "fldzlGfK7FQDwbxKq",
  fechaCierre: "fldi96aj0Qg16WcSu",
  fotos: "fldnpONFiyHKApeLs",
  montoCot: "fldIpEOJJlNRdt2kl",
  estadoCot: "fld6GXcdnr9wdRkEV",
};
const ESTADOS_COT = ["Por enviar", "Enviada", "Negociando", "Aceptada", "Rechazada"];
const C = {
  resumen: "fldVPyNY68Xi9VCad",
  cliente: "fld4SrvGMZxCEPuWk",
  fecha: "fldwWknrrk8JClKj8",
  tipo: "fldkCZju210hsDb4x",
  nota: "fldDNWNNyIARiVi81",
  resultado: "fldM0bI2aEY2IHP2s",
};
// Procedencias que usa Henry. "Call center" ahora es "Call marketing" y "Call alianza" es "Alianza Promart".
const PROCEDENCIAS = ["Call marketing", "Alianza Promart", "Campo", "Referido", "Datos", "Denuncia policial"];
const PROC_ESCRIBIR: Record<string, string> = {};
function procedencia(sel: string | null, lead: string | null): string | null {
  const canon = (v: string | null) => {
    const t = (v ?? "").trim().toLowerCase();
    if (!t) return null;
    if (t === "call center" || t === "call marketing" || t.startsWith("marketing")) return "Call marketing";
    if (t === "call alianza") return "Alianza Promart";
    if (t.startsWith("alianza promart") || t.startsWith("alianza. pro")) return "Alianza Promart";
    if (t === "campo" || t === "visita campo" || t === "visita en frío" || t === "visita en frio") return "Campo";
    if (t === "referido") return "Referido";
    if (t === "datos") return "Datos";
    if (t.startsWith("denuncia policial")) return "Denuncia policial";
    return null;
  };
  return canon(lead) ?? canon(sel) ?? (sel?.trim() || null) ?? (lead?.trim() || null);
}
const RESULTADOS = ["Hecha", "No estaba", "Reprogramada", "Cancelada"];

const env = (k: string) => (globalThis as any).process?.env?.[k] as string | undefined;

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function at(path: string, init: { method?: string; body?: unknown } = {}) {
  const token = env("AIRTABLE_TOKEN");
  let r: Response;
  try {
    r = await fetch(`https://api.airtable.com/v0/${BASE}/${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new HttpError(502, "No se pudo conectar con Airtable. Intenta de nuevo en un momento.");
  }
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = data?.error?.message || data?.error?.type || data?.error || r.statusText;
    if (r.status === 401 || r.status === 403) throw new HttpError(502, `Airtable rechazó la llave (${m}). Revisa que la llave tenga acceso a la base CRM Prosegur - Henry.`);
    throw new HttpError(502, `Airtable: ${m}`);
  }
  return data;
}

async function subirFoto(recordId: string, contentType: string, file: string, filename: string) {
  let r: Response;
  try {
    r = await fetch(`https://content.airtable.com/v0/${BASE}/${recordId}/${F.fotos}/uploadAttachment`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env("AIRTABLE_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ contentType, file, filename }),
    });
  } catch {
    throw new HttpError(502, "No se pudo conectar con Airtable para subir la foto.");
  }
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(502, `Airtable no aceptó la foto: ${data?.error?.message ?? data?.error?.type ?? r.statusText}`);
  return data;
}

async function listar(tabla: string, params: Record<string, string> = {}) {
  const out: any[] = [];
  let offset: string | undefined;
  do {
    const q = new URLSearchParams({ ...params, pageSize: "100", returnFieldsByFieldId: "true" });
    if (offset) q.set("offset", offset);
    const d = await at(`${tabla}?${q}`);
    out.push(...d.records);
    offset = d.offset;
  } while (offset);
  return out;
}

// ---------- conversión ----------
const nom = (v: any) => (v && typeof v === "object" ? v.name : v) ?? null;

function coordsDeUrl(u: string | null): [number, number] | null {
  if (!u) return null;
  const m = u.match(/(?:query=|q=|@|ll=)(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || u.match(/(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

function aCliente(r: any) {
  const f = r.fields ?? {};
  const maps = f[F.maps] ?? null;
  const c = coordsDeUrl(maps);
  return {
    id: r.id,
    nombre_apellido: f[F.nombre] ?? "",
    telefono: f[F.telefono] ?? "",
    correo: f[F.correo] ?? null,
    direccion: f[F.direccion] ?? null,
    distrito: nom(f[F.distrito]),
    tipo: nom(f[F.tipo]),
    estado: nom(f[F.etapa]),
    estado_llamada: nom(f[F.estadoLlamada]),
    observaciones: f[F.observacion] ?? null,
    maps_url: maps,
    latitud: c ? c[0] : null,
    longitud: c ? c[1] : null,
    proxima_accion: f[F.proximaAccion] ?? null,
    procedencia: procedencia(nom(f[F.procedencia]), f[F.procedenciaLead] ?? null),
    seguimiento: nom(f[F.seguimiento]),
    resultado: nom(f[F.resultado]),
    whatsapp_enviado: !!f[F.waEnviado],
    fecha_recoleccion: f[F.fechaRecoleccion] ?? null,
    fecha_visita: f[F.fechaVisita] ?? null,
    fecha_llamada: f[F.fechaLlamada] ?? null,
    ultima_llamada: f[F.ultimaLlamada] ?? null,
    fecha_cierre: f[F.fechaCierre] ?? null,
    monto_cotizacion: typeof f[F.montoCot] === "number" ? f[F.montoCot] : null,
    estado_cotizacion: nom(f[F.estadoCot]),
    fotos: (f[F.fotos] ?? []).map((a: any) => ({ id: a.id, url: a.url, mini: a.thumbnails?.large?.url ?? a.url, nombre: a.filename ?? "foto" })),
    created_at: r.createdTime,
  };
}

function aContacto(r: any) {
  const f = r.fields ?? {};
  return {
    id: r.id,
    cliente_id: (f[C.cliente] ?? [])[0] ?? null,
    fecha_hora: f[C.fecha] ?? r.createdTime,
    tipo: nom(f[C.tipo]) ?? "Visita",
    nota: f[C.nota] ?? null,
    resultado: nom(f[C.resultado]),
  };
}

const txt = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
// Opciones de selección: se envían tal cual para no crear opciones nuevas en Airtable.
const opc = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const soloDigitos = (s: string) => s.replace(/\D/g, "");
const hoyLima = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });

function campos(v: any) {
  const tel = soloDigitos(String(v.telefono ?? ""));
  const out: Record<string, unknown> = {
    [F.nombre]: txt(v.nombre_apellido),
    [F.telefono]: tel || null,
    [F.correo]: txt(v.correo),
    [F.direccion]: txt(v.direccion),
    [F.distrito]: opc(v.distrito),
    [F.tipo]: opc(v.tipo),
    [F.etapa]: opc(v.estado),
    [F.observacion]: txt(v.observaciones),
  };
  // Solo se guarda si es una de tus procedencias; así no se tocan los valores antiguos.
  if (PROCEDENCIAS.includes(v.procedencia)) out[F.procedencia] = PROC_ESCRIBIR[v.procedencia] ?? v.procedencia;
  if (/^9\d{8}$/.test(tel)) out[F.whatsapp] = `https://wa.me/51${tel}`;
  const lat = Number(v.latitud), lng = Number(v.longitud);
  if (v.latitud != null && v.longitud != null && Number.isFinite(lat) && Number.isFinite(lng)) {
    out[F.maps] = `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
  } else {
    out[F.maps] = txt(v.maps_url);
  }
  return out;
}

// ---------- sesión ----------
function secreto() {
  return `${env("CLAVE_APP")}::${env("AIRTABLE_TOKEN")}`;
}
function firmar(exp: number) {
  return createHmac("sha256", secreto()).update(String(exp)).digest("base64url");
}
function iguales(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function tokenValido(tok: string | undefined) {
  if (!tok) return false;
  const [expS, firma] = tok.split(".");
  const exp = Number(expS);
  if (!exp || exp < Date.now() || !firma) return false;
  return iguales(firma, firmar(exp));
}

// La clave vale si es la de Vercel (CLAVE_APP) o la que Henry escribe en Airtable,
// tabla "Clave de la app", columna "Clave nueva" (así puede cambiarla si la olvida).
async function claveValida(clave: string) {
  if (iguales(clave, String(env("CLAVE_APP")).trim())) return true;
  try {
    const d = await at(`${T_CLAVE}?returnFieldsByFieldId=true&pageSize=10`);
    for (const r of d.records ?? []) {
      const nueva = String(r.fields?.[F_CLAVE_NUEVA] ?? "").trim();
      if (nueva.length >= 4 && iguales(clave, nueva)) return true;
    }
  } catch { /* si Airtable no responde, solo vale la clave de Vercel */ }
  return false;
}

const ID = /^rec[A-Za-z0-9]{14}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

async function contactosDe(clienteId: string) {
  const cli = await at(`${T_CLI}/${clienteId}?returnFieldsByFieldId=true`);
  const ids: string[] = cli.fields?.[F.contactos] ?? [];
  if (!ids.length) return [];
  const out: any[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const parte = ids.slice(i, i + 50);
    const formula = `OR(${parte.map((x) => `RECORD_ID()='${x}'`).join(",")})`;
    out.push(...(await listar(T_CON, { filterByFormula: formula })));
  }
  return out.map(aContacto).sort((a, b) => (a.fecha_hora < b.fecha_hora ? 1 : -1));
}

// Avance automático del embudo al registrar un WhatsApp o una llamada.
const ANTES_DE_CONTACTO = ["", "Nuevo", "No contesta", "Telp Apagado", "telp ocupado", "Llamar nuevamente"];
function nuevaEtapa(actual: string | null, tipo: string, llamada: string | null): string | null {
  const a = (actual ?? "").trim();
  if (tipo === "WhatsApp") return a === "" || a === "Nuevo" ? "WhatsApp enviado" : null;
  if (tipo === "Llamada" && llamada === "contesto") return [...ANTES_DE_CONTACTO, "WhatsApp enviado"].includes(a) ? "Contactado" : null;
  if (tipo === "Llamada" && llamada === "no_contesto") return a === "" || a === "Nuevo" ? "No contesta" : null;
  return null;
}
function etapaPorVisita(actual: string | null, resultado: string | null): string | null {
  if (!resultado || resultado === "Hecha") return avanzarA(actual, "Visitado");
  if (resultado === "Reprogramada") return avanzarA(actual, "Visita agendada");
  return null;
}

// Embudo hasta Vendido: cada etapa tiene un orden y nunca se retrocede.
const RANGO: Record<string, number> = {
  "": 0, "Nuevo": 0, "No contesta": 0, "Telp Apagado": 0, "telp ocupado": 0, "Llamar nuevamente": 0, "WhatsApp enviado": 0,
  "Contactado": 1, "Seguimiento": 1, "Visita agendada": 2, "Visitado": 3, "Cotización enviada": 4, "Cierre ganado": 5, "Cliente": 5,
};
const PERDIDOS = ["No quiere", "TelpNoExiste"];
/** Devuelve `destino` solo si el cliente está en una etapa anterior (y no está cerrado). */
function avanzarA(actual: string | null, destino: string): string | null {
  const a = (actual ?? "").trim();
  if (PERDIDOS.includes(a)) return null;
  const r = RANGO[a] ?? 0;
  return r < RANGO[destino] ? destino : null;
}

async function registrarContacto(clienteId: string, nombre: string, tipo: string, nota: string | null, fecha?: string, resultado?: string | null, reprogramar?: string | null,
  avance?: { etapa: string | null; estadoLlamada: string | null; llamada: string | null }, proximaActual?: string | null) {
  const ahora = fecha ?? new Date().toISOString();
  const fc: Record<string, unknown> = { [C.resumen]: `${tipo} - ${nombre}`, [C.cliente]: [clienteId], [C.fecha]: ahora, [C.tipo]: tipo, [C.nota]: nota };
  if (resultado) fc[C.resultado] = resultado;
  await at(T_CON, { method: "POST", body: { typecast: true, records: [{ fields: fc }] } });
  const extra: Record<string, unknown> = {};
  if (reprogramar) extra[F.proximaAccion] = reprogramar;
  // Si tenía una acción pendiente para hoy o atrasada, con este contacto queda hecha y sale de "Por hacer".
  else if (proximaActual && proximaActual.slice(0, 10) <= hoyLima()) extra[F.proximaAccion] = null;
  if (tipo === "Visita") extra[F.fechaVisita] = hoyLima();
  if (tipo === "Llamada") { extra[F.fechaLlamada] = hoyLima(); extra[F.ultimaLlamada] = ahora; }
  if (tipo === "WhatsApp") extra[F.waEnviado] = true;
  let etapa: string | null = null;
  if (avance) {
    etapa = tipo === "Visita" ? etapaPorVisita(avance.etapa, resultado ?? null) : nuevaEtapa(avance.etapa, tipo, avance.llamada);
    if (etapa) extra[F.etapa] = etapa;
    if (tipo === "Llamada" && avance.llamada) {
      extra[F.resultado] = avance.llamada === "contesto" ? "Respondió" : "No contesta";
      const el = (avance.estadoLlamada ?? "").trim();
      if (["", "Pendiente", "nuevo", "No contesta"].includes(el)) extra[F.estadoLlamada] = avance.llamada === "contesto" ? "Llamado" : "No contesta";
    }
  }
  await at(`${T_CLI}/${clienteId}`, { method: "PATCH", body: { typecast: true, fields: extra } });
  return etapa;
}

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (!env("AIRTABLE_TOKEN") || !env("CLAVE_APP")) throw new HttpError(503, "La app aún no está configurada: falta la llave de Airtable o la clave de la app en Vercel.");
    const accion = String(req.query?.accion ?? "");
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};

    if (accion === "login") {
      if (req.method !== "POST") throw new HttpError(405, "Método no permitido");
      // Sin espacios al inicio o al final: el teclado del celular a veces agrega uno.
      const clave = String(body.clave ?? "").trim();
      if (!clave || !(await claveValida(clave))) {
        await new Promise((r) => setTimeout(r, 800)); // frena intentos seguidos
        throw new HttpError(401, "Clave incorrecta");
      }
      const exp = Date.now() + 1000 * 60 * 60 * 24 * 60; // 60 días
      return res.status(200).json({ token: `${exp}.${firmar(exp)}` });
    }

    const auth = String(req.headers?.authorization ?? "").replace(/^Bearer\s+/i, "");
    if (!tokenValido(auth)) throw new HttpError(401, "Sesión vencida. Vuelve a ingresar.");

    const id = String(req.query?.id ?? "");
    switch (accion) {
      case "clientes": {
        const [recs, cons] = await Promise.all([listar(T_CLI), listar(T_CON)]);
        const cuenta = new Map<string, number>();
        for (const k of cons) {
          const tipo = nom(k.fields?.[C.tipo]);
          if (tipo !== "WhatsApp" && tipo !== "Llamada") continue;
          for (const cid of (k.fields?.[C.cliente] ?? []) as string[]) cuenta.set(cid, (cuenta.get(cid) ?? 0) + 1);
        }
        const lista = recs.map((r: any) => {
          const c: any = aCliente(r);
          let n = cuenta.get(r.id) ?? 0;
          // Contactos hechos fuera de la app (marcados en Airtable) cuentan como uno.
          if (n === 0 && (c.whatsapp_enviado || c.fecha_llamada || c.ultima_llamada)) n = 1;
          c.contactos_seguimiento = n;
          return c;
        }).sort((a: any, b: any) => (a.created_at < b.created_at ? 1 : -1));
        return res.status(200).json(lista);
      }
      case "cliente": {
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        return res.status(200).json(aCliente(await at(`${T_CLI}/${id}?returnFieldsByFieldId=true`)));
      }
      case "crear": {
        if (req.method !== "POST") throw new HttpError(405, "Método no permitido");
        if (!txt(body.nombre_apellido)) throw new HttpError(400, "Falta el nombre");
        const d = await at(`${T_CLI}?returnFieldsByFieldId=true`, { method: "POST", body: { typecast: true, records: [{ fields: campos(body) }] } });
        const nuevo = d.records[0];
        await registrarContacto(nuevo.id, txt(body.nombre_apellido)!, "Visita", "Registro del cliente desde la app");
        return res.status(200).json({ id: nuevo.id });
      }
      case "editar": {
        if (req.method !== "PATCH") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const antes = aCliente(await at(`${T_CLI}/${id}?returnFieldsByFieldId=true`));
        const ea = (antes.estado ?? "").trim(), en = String(body.estado ?? "").trim();
        // Si al editar cambias la etapa a una que significa que ya lo contactaste, se anota como contacto
        // y el cliente sale de "Por contactar", igual que con los botones de llamada o WhatsApp.
        const tipoPorEtapa: Record<string, string> = {
          "WhatsApp enviado": "WhatsApp", "Contactado": "Llamada", "Seguimiento": "Llamada", "Llamar nuevamente": "Llamada",
          "No contesta": "Llamada", "Telp Apagado": "Llamada", "telp ocupado": "Llamada", "Visitado": "Visita",
        };
        const tipoE = en && en !== ea ? tipoPorEtapa[en] : undefined;
        if (tipoE) {
          const oa = (antes.observaciones ?? "").trim(), on = String(body.observaciones ?? "").trim();
          const agregado = on && on !== oa ? (on.startsWith(oa) ? on.slice(oa.length).trim() : on) : "";
          const nota = `Anotado al editar: ${en}${agregado ? `. ${agregado.slice(0, 500)}` : ""}`;
          await registrarContacto(id, antes.nombre_apellido || "Cliente", tipoE, nota, undefined, null, null, undefined, antes.proxima_accion);
          if (tipoE === "Llamada") {
            const contesto = ["Contactado", "Seguimiento", "Llamar nuevamente"].includes(en);
            const resultadoL = en === "Telp Apagado" ? "Teléfono apagado" : en === "telp ocupado" ? "telp ocupado " : contesto ? "Respondió" : "No contesta";
            const el = (antes.estado_llamada ?? "").trim();
            await at(`${T_CLI}/${id}`, { method: "PATCH", body: { typecast: true, fields: {
              [F.resultado]: resultadoL,
              ...(["", "Pendiente", "nuevo", "No contesta"].includes(el) ? { [F.estadoLlamada]: contesto ? "Llamado" : "No contesta" } : {}),
            } } });
          }
        }
        await at(`${T_CLI}/${id}`, { method: "PATCH", body: { typecast: true, fields: campos(body) } });
        return res.status(200).json({ ok: true, contacto: tipoE ?? null });
      }
      case "eliminar": {
        if (req.method !== "DELETE") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const cons = await contactosDe(id);
        for (let i = 0; i < cons.length; i += 10) {
          const q = cons.slice(i, i + 10).map((c) => `records[]=${c.id}`).join("&");
          await at(`${T_CON}?${q}`, { method: "DELETE" });
        }
        await at(`${T_CLI}/${id}`, { method: "DELETE" });
        return res.status(200).json({ ok: true });
      }
      case "agendar": {
        if (req.method !== "PATCH") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const fecha = String(body.fecha ?? "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new HttpError(400, "Fecha no válida");
        const cliA = aCliente(await at(`${T_CLI}/${id}?returnFieldsByFieldId=true`));
        const etapaA = avanzarA(cliA.estado, "Visita agendada");
        await at(`${T_CLI}/${id}`, { method: "PATCH", body: { typecast: true, fields: { [F.proximaAccion]: fecha, ...(etapaA ? { [F.etapa]: etapaA } : {}) } } });
        return res.status(200).json({ ok: true, etapa: etapaA });
      }
      case "cotizacion": {
        if (req.method !== "PATCH") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const monto = body.monto === null || body.monto === "" || body.monto === undefined ? null : Number(body.monto);
        if (monto !== null && (!Number.isFinite(monto) || monto < 0 || monto > 10_000_000)) throw new HttpError(400, "Monto no válido");
        const estado = ESTADOS_COT.includes(body.estado) ? body.estado : null;
        const cliC = aCliente(await at(`${T_CLI}/${id}?returnFieldsByFieldId=true`));
        const campos: Record<string, unknown> = { [F.montoCot]: monto === null ? null : Math.round(monto * 100) / 100, [F.estadoCot]: estado };
        let etapaC: string | null = null;
        if (estado === "Aceptada") {
          const ya = ["Cierre ganado", "Cliente"].includes((cliC.estado ?? "").trim());
          if (!ya) { etapaC = "Cierre ganado"; campos[F.etapa] = etapaC; campos[F.fechaCierre] = hoyLima(); }
        } else if (monto !== null || (estado && estado !== "Por enviar" && estado !== "Rechazada")) {
          etapaC = avanzarA(cliC.estado, "Cotización enviada");
          if (etapaC) campos[F.etapa] = etapaC;
        }
        await at(`${T_CLI}/${id}`, { method: "PATCH", body: { typecast: true, fields: campos } });
        return res.status(200).json({ ok: true, etapa: etapaC });
      }
      case "no_quiere": {
        if (req.method !== "PATCH") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const motivo = txt(body.motivo);
        const cliN = aCliente(await at(`${T_CLI}/${id}?returnFieldsByFieldId=true`));
        const obsN = motivo ? [cliN.observaciones, `No quiere la oferta (${hoyLima()}): ${motivo}`].filter(Boolean).join("\n") : null;
        await at(`${T_CLI}/${id}`, { method: "PATCH", body: { typecast: true, fields: { [F.etapa]: "No quiere", [F.fechaCierre]: hoyLima(), ...(obsN ? { [F.observacion]: obsN } : {}) } } });
        return res.status(200).json({ ok: true, etapa: "No quiere" });
      }
      case "vendido": {
        if (req.method !== "PATCH") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        await at(`${T_CLI}/${id}`, { method: "PATCH", body: { typecast: true, fields: { [F.etapa]: "Cierre ganado", [F.fechaCierre]: hoyLima() } } });
        return res.status(200).json({ ok: true, etapa: "Cierre ganado" });
      }
      case "foto_subir": {
        if (req.method !== "POST") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const tipoImg = String(body.contentType ?? "");
        const archivo = String(body.file ?? "");
        if (!["image/jpeg", "image/png", "image/webp"].includes(tipoImg)) throw new HttpError(400, "Solo se pueden subir fotos");
        if (!archivo || archivo.length > 4_000_000 || !/^[A-Za-z0-9+/=]+$/.test(archivo)) throw new HttpError(400, "La foto es muy grande o no es válida");
        const nombre = String(body.filename ?? "foto.jpg").replace(/[^\w.\- ]/g, "").slice(0, 80) || "foto.jpg";
        await subirFoto(id, tipoImg, archivo, nombre);
        return res.status(200).json({ ok: true });
      }
      case "foto_quitar": {
        if (req.method !== "DELETE") throw new HttpError(405, "Método no permitido");
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        const foto = String(req.query?.foto ?? "");
        if (!/^att[A-Za-z0-9]{14}$/.test(foto)) throw new HttpError(400, "Foto no válida");
        const rec = await at(`${T_CLI}/${id}?returnFieldsByFieldId=true`);
        const quedan = (rec.fields?.[F.fotos] ?? []).filter((a: any) => a.id !== foto).map((a: any) => ({ id: a.id }));
        await at(`${T_CLI}/${id}`, { method: "PATCH", body: { fields: { [F.fotos]: quedan } } });
        return res.status(200).json({ ok: true });
      }
      case "contactos_cliente": {
        if (!ID.test(id)) throw new HttpError(400, "Cliente no válido");
        return res.status(200).json(await contactosDe(id));
      }
      case "contactos_rango": {
        const inicio = String(req.query?.inicio ?? ""), fin = String(req.query?.fin ?? "");
        if (!ISO.test(inicio) || !ISO.test(fin)) throw new HttpError(400, "Fechas no válidas");
        const formula = `AND(NOT(IS_BEFORE({Fecha y hora}, '${inicio}')), IS_BEFORE({Fecha y hora}, '${fin}'))`;
        const recs = await listar(T_CON, { filterByFormula: formula });
        return res.status(200).json(recs.map(aContacto).sort((a, b) => (a.fecha_hora < b.fecha_hora ? 1 : -1)));
      }
      case "contacto_crear": {
        if (req.method !== "POST") throw new HttpError(405, "Método no permitido");
        const cid = String(body.cliente_id ?? "");
        if (!ID.test(cid)) throw new HttpError(400, "Cliente no válido");
        const tipo = ["Visita", "Llamada", "WhatsApp"].includes(body.tipo) ? body.tipo : "Visita";
        const cli = aCliente(await at(`${T_CLI}/${cid}?returnFieldsByFieldId=true`));
        const resultado = tipo === "Visita" && RESULTADOS.includes(body.resultado) ? body.resultado : null;
        const rep = String(body.reprogramar ?? "");
        const reprogramar = resultado === "Reprogramada" && /^\d{4}-\d{2}-\d{2}$/.test(rep) ? rep : null;
        const llamada = tipo === "Llamada" && ["contesto", "no_contesto"].includes(body.llamada) ? String(body.llamada) : null;
        const etapa = await registrarContacto(cid, cli.nombre_apellido || "Cliente", tipo, txt(body.nota), undefined, resultado, reprogramar,
          { etapa: cli.estado, estadoLlamada: cli.estado_llamada, llamada }, cli.proxima_accion);
        return res.status(200).json({ ok: true, etapa });
      }
      default:
        throw new HttpError(404, "Acción no encontrada");
    }
  } catch (e: any) {
    const status = e instanceof HttpError ? e.status : 500;
    return res.status(status).json({ error: e?.message ?? "Error inesperado" });
  }
}
