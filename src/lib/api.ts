const LLAVE = "crm-alupa-sesion";
const LLAVE_VIEJA = "crm-henry-sesion";

export type Sesion = { a: string; r: string };

function leer(): Sesion | null {
  try {
    const s = JSON.parse(localStorage.getItem(LLAVE) ?? "null");
    return s && typeof s.a === "string" && typeof s.r === "string" ? s : null;
  } catch { return null; }
}

export const sesion = {
  get: leer,
  set: (s: Sesion) => { localStorage.setItem(LLAVE, JSON.stringify(s)); localStorage.removeItem(LLAVE_VIEJA); },
  borrar: () => { localStorage.removeItem(LLAVE); localStorage.removeItem(LLAVE_VIEJA); },
};

const oyentes = new Set<() => void>();
export const alCerrarSesion = (fn: () => void) => { oyentes.add(fn); return () => { oyentes.delete(fn); }; };

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

const SIN_SESION = ["login", "refrescar", "registro"];

async function llamar(accion: string, opts: { method?: string; params?: Record<string, string>; body?: unknown }, token: string | null) {
  const q = new URLSearchParams({ accion, ...(opts.params ?? {}) });
  try {
    return await fetch(`/api/crm?${q}`, {
      method: opts.method ?? "GET",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Sin conexión a internet. Revisa tu señal.");
  }
}

// Si varias pantallas piden a la vez con la sesión vencida, se renueva una sola vez.
let renovando: Promise<boolean> | null = null;
function renovar(): Promise<boolean> {
  if (!renovando) {
    renovando = (async () => {
      const s = leer();
      if (!s) return false;
      try {
        const r = await llamar("refrescar", { method: "POST", body: { r: s.r } }, null);
        if (!r.ok) return false;
        const nueva = (await r.json()) as Sesion;
        if (!nueva?.a || !nueva?.r) return false;
        sesion.set(nueva);
        return true;
      } catch { return false; }
    })().finally(() => { setTimeout(() => { renovando = null; }, 0); });
  }
  return renovando;
}

export async function api<T>(accion: string, opts: { method?: string; params?: Record<string, string>; body?: unknown } = {}): Promise<T> {
  const conSesion = !SIN_SESION.includes(accion);
  let r = await llamar(accion, opts, conSesion ? leer()?.a ?? null : null);
  if (r.status === 401 && conSesion && (await renovar())) r = await llamar(accion, opts, leer()?.a ?? null);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && conSesion) { sesion.borrar(); oyentes.forEach((f) => f()); }
    throw new ApiError(r.status, (data as { error?: string }).error ?? "No se pudo completar");
  }
  return data as T;
}
