import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { fechaHoraLima, mensajeError, soles } from "@/lib/crm";
import { equipoQuery, type Miembro } from "@/components/crm/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useYo } from "@/App";

type Fila = { vendedor_id: string; nombre: string; rol: string; clientes: number; visitas: number; llamadas: number; whatsapp: number; cierres: number; monto_cierres: number };
const ROL: Record<string, string> = { jefe: "👑 Jefe", supervisor: "🧭 Supervisor", vendedor: "🧑‍💼 Vendedor" };

function NuevoUsuario({ supervisores, onListo }: { supervisores: Miembro[]; onListo: () => void }) {
  const { data: yo } = useYo();
  const [v, setV] = useState({ nombre: "", usuario: "", correo: "", telefono: "", clave: "", rol: "vendedor", supervisor_id: "" });
  const cambiar = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const crear = useMutation({
    mutationFn: () => api<{ usuario: string; correo_de_ingreso: string }>("usuario_crear", { method: "POST", body: { ...v, supervisor_id: v.supervisor_id || null } }),
    onSuccess: (r) => {
      toast.success(`Usuario creado. Entra con: ${v.correo.trim() ? r.correo_de_ingreso : r.usuario}`);
      setV({ nombre: "", usuario: "", correo: "", telefono: "", clave: "", rol: "vendedor", supervisor_id: "" });
      onListo();
    },
    onError: (e) => toast.error(mensajeError(e)),
  });
  const enviar = (e: FormEvent) => { e.preventDefault(); crear.mutate(); };
  return (
    <form onSubmit={enviar} className="space-y-3 rounded-2xl border-2 border-gold bg-card p-4 shadow-sm">
      <h2 className="font-semibold">➕ Nuevo integrante</h2>
      <div className="space-y-1"><Label htmlFor="n">Nombre y apellido</Label><Input id="n" required className="h-12 text-base" value={v.nombre} onChange={cambiar("nombre")} /></div>
      <div className="space-y-1"><Label htmlFor="u">Usuario para entrar (sin espacios)</Label>
        <Input id="u" required autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-12 text-base" value={v.usuario}
          onChange={(e) => setV({ ...v, usuario: e.target.value.toLowerCase().replace(/\s/g, "") })} /></div>
      <div className="space-y-1"><Label htmlFor="c">Correo (opcional)</Label><Input id="c" type="email" autoCapitalize="none" className="h-12 text-base" value={v.correo} onChange={cambiar("correo")} /></div>
      <div className="space-y-1"><Label htmlFor="t">Celular (opcional)</Label><Input id="t" inputMode="tel" className="h-12 text-base" value={v.telefono} onChange={cambiar("telefono")} /></div>
      {yo?.rol === "jefe" && (
        <div className="space-y-1"><Label htmlFor="r">Perfil</Label>
          <select id="r" className="h-12 w-full rounded-lg border bg-card px-3 text-base" value={v.rol} onChange={cambiar("rol")}>
            <option value="vendedor">Vendedor</option><option value="supervisor">Supervisor</option><option value="jefe">Jefe</option>
          </select></div>
      )}
      {yo?.rol === "jefe" && v.rol === "vendedor" && (
        <div className="space-y-1"><Label htmlFor="s">Supervisor</Label>
          <select id="s" className="h-12 w-full rounded-lg border bg-card px-3 text-base" value={v.supervisor_id} onChange={cambiar("supervisor_id")}>
            <option value="">Sin supervisor (lo ves tú)</option>
            {supervisores.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select></div>
      )}
      <div className="space-y-1"><Label htmlFor="k">Clave inicial (mínimo 8)</Label>
        <Input id="k" required minLength={8} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-12 text-base" value={v.clave} onChange={cambiar("clave")} /></div>
      <p className="text-xs text-muted-foreground">Pásale su usuario y su clave por WhatsApp. Si tiene correo, también puede entrar con su correo.</p>
      <Button type="submit" disabled={crear.isPending} className="h-12 w-full text-base">{crear.isPending ? "Creando…" : "Crear usuario"}</Button>
    </form>
  );
}

function Integrante({ m, supervisores, esJefe, yoId }: { m: Miembro; supervisores: Miembro[]; esJefe: boolean; yoId: string }) {
  const qc = useQueryClient();
  const [clave, setClave] = useState("");
  const [abierto, setAbierto] = useState(false);
  const refrescar = () => qc.invalidateQueries({ queryKey: ["equipo"] });
  const editar = useMutation({
    mutationFn: (cambios: Record<string, unknown>) => api("usuario_editar", { method: "PATCH", params: { id: m.id }, body: cambios }),
    onSuccess: () => { refrescar(); toast.success("Cambios guardados"); },
    onError: (e) => toast.error(mensajeError(e)),
  });
  const ponerClave = useMutation({
    mutationFn: () => api("usuario_clave", { method: "POST", body: { id: m.id, clave } }),
    onSuccess: () => { setClave(""); toast.success("Clave cambiada. Pásasela por WhatsApp."); },
    onError: (e) => toast.error(mensajeError(e)),
  });
  const esYo = m.id === yoId;
  return (
    <li className={`rounded-2xl bg-card p-4 shadow-sm ${m.activo ? "" : "opacity-60"}`}>
      <button type="button" onClick={() => setAbierto((a) => !a)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-left">
        <span className="min-w-0">
          <span className="block truncate font-semibold">{m.nombre}{esYo ? " (yo)" : ""}</span>
          <span className="text-xs text-muted-foreground">{m.usuario ? `Usuario: ${m.usuario} · ` : ""}{m.ultimo_ingreso ? `Entró: ${fechaHoraLima(m.ultimo_ingreso)}` : "Aún no entra"}</span>
        </span>
        <span className="text-sm font-semibold">{ROL[m.rol]}{m.activo ? "" : " · inactivo"}</span>
      </button>
      {abierto && !esYo && (
        <div className="mt-3 space-y-3 border-t pt-3">
          {esJefe && (
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Perfil" className="h-11 rounded-lg border bg-card px-2 text-base" value={m.rol} onChange={(e) => editar.mutate({ rol: e.target.value })}>
                <option value="vendedor">Vendedor</option><option value="supervisor">Supervisor</option><option value="jefe">Jefe</option>
              </select>
              {m.rol === "vendedor" ? (
                <select aria-label="Supervisor" className="h-11 rounded-lg border bg-card px-2 text-base" value={m.supervisor_id ?? ""} onChange={(e) => editar.mutate({ supervisor_id: e.target.value || null })}>
                  <option value="">Sin supervisor</option>
                  {supervisores.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              ) : <span />}
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Input aria-label="Clave nueva" placeholder="Clave nueva (mínimo 8)" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-11 text-base" value={clave} onChange={(e) => setClave(e.target.value)} />
            <Button variant="outline" className="h-11" disabled={clave.trim().length < 8 || ponerClave.isPending} onClick={() => ponerClave.mutate()}>🔑 Cambiar</Button>
          </div>
          <Button variant={m.activo ? "destructive" : "outline"} className="h-11 w-full" disabled={editar.isPending} onClick={() => editar.mutate({ activo: !m.activo })}>
            {m.activo ? "Desactivar (ya no podrá entrar)" : "Volver a activar"}
          </Button>
        </div>
      )}
    </li>
  );
}

export default function Equipo() {
  const qc = useQueryClient();
  const { data: yo } = useYo();
  const equipo = useQuery(equipoQuery());
  const resumen = useQuery({ queryKey: ["equipo", "resumen"], queryFn: () => api<Fila[]>("equipo_resumen") });
  const [nuevo, setNuevo] = useState(false);
  if (yo && yo.rol === "vendedor") return <p>Esta pantalla es para el jefe o el supervisor.</p>;
  const lista = equipo.data ?? [];
  const supervisores = lista.filter((m) => m.rol === "supervisor" && m.activo);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold">👥 Mi equipo</h1>
        <Button className="h-11" onClick={() => setNuevo((n) => !n)}>{nuevo ? "Cerrar" : "➕ Agregar"}</Button>
      </div>
      {yo && <p className="text-sm text-muted-foreground">{yo.empresa}</p>}
      {nuevo && <NuevoUsuario supervisores={supervisores} onListo={() => { setNuevo(false); qc.invalidateQueries({ queryKey: ["equipo"] }); }} />}

      <section className="space-y-2 rounded-2xl bg-card p-4 shadow-sm">
        <h2 className="font-semibold">📈 Este mes por vendedor</h2>
        {resumen.isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
        {resumen.error && <p className="text-sm text-destructive">{mensajeError(resumen.error)}</p>}
        <ul className="divide-y">
          {(resumen.data ?? []).map((f) => (
            <li key={f.vendedor_id} className="py-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><span className="truncate font-medium">{f.nombre}</span><span className="text-sm font-semibold text-primary">{f.clientes} clientes</span></div>
              <div className="text-xs text-muted-foreground">📍 {f.visitas} visitas · 📞 {f.llamadas} llamadas · 💬 {f.whatsapp} WhatsApp · 🎉 {f.cierres} ventas ({soles(Number(f.monto_cierres) || 0)})</div>
            </li>
          ))}
        </ul>
      </section>

      {equipo.isLoading && <p className="text-muted-foreground">Cargando tu equipo…</p>}
      {equipo.error && <p className="text-destructive">{mensajeError(equipo.error)}</p>}
      <ul className="space-y-2">
        {lista.map((m) => <Integrante key={m.id} m={m} supervisores={supervisores} esJefe={yo?.rol === "jefe"} yoId={yo?.id ?? ""} />)}
      </ul>
      <p className="text-xs text-muted-foreground">Para pasar un cliente a otro vendedor, ábrelo y cambia el vendedor debajo de su procedencia.</p>
    </div>
  );
}
