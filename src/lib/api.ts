const LLAVE = "crm-henry-sesion";

export const sesion = {
  get: () => localStorage.getItem(LLAVE),
  set: (t: string) => localStorage.setItem(LLAVE, t),
  borrar: () => localStorage.removeItem(LLAVE),
};

const oyentes = new Set<() => void>();
export const alCerrarSesion = (fn: () => void) => { oyentes.add(fn); return () => { oyentes.delete(fn); }; };

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

export async function api<T>(accion: string, opts: { method?: string; params?: Record<string, string>; body?: unknown } = {}): Promise<T> {
  const q = new URLSearchParams({ accion, ...(opts.params ?? {}) });
  let r: Response;
  try {
    r = await fetch(`/api/crm?${q}`, {
      method: opts.method ?? "GET",
      headers: { "Content-Type": "application/json", ...(sesion.get() ? { Authorization: `Bearer ${sesion.get()}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Sin conexión a internet. Revisa tu señal.");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && accion !== "login") { sesion.borrar(); oyentes.forEach((f) => f()); }
    throw new ApiError(r.status, (data as { error?: string }).error ?? "No se pudo completar");
  }
  return data as T;
}
