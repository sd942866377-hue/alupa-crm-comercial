import { useState, type FormEvent } from "react";
import { LocateFixed } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { colorEstado, DISTRITOS, ESTADO_INICIAL, ESTADOS, normalizarTelefono, PROCEDENCIAS, telefonoValido, TIPOS_CLIENTE } from "@/lib/crm";
import { MapaSelector } from "./MapaSelector";
import type { Cliente } from "./data";
import { eProc } from "@/lib/emojis";

type SoloLectura = "id" | "created_at" | "estado_llamada" | "proxima_accion" | "seguimiento" | "resultado"
  | "whatsapp_enviado" | "fecha_recoleccion" | "fecha_visita" | "fecha_llamada" | "ultima_llamada" | "fecha_cierre" | "fotos" | "monto_cotizacion" | "estado_cotizacion";
export type ClienteInput = Omit<Cliente, SoloLectura>;

const VACIO: ClienteInput = {
  nombre_apellido: "", telefono: "", correo: null, direccion: null, distrito: null,
  tipo: "Casa", estado: ESTADO_INICIAL, procedencia: "Campo", latitud: null, longitud: null, observaciones: null, maps_url: null,
};

const conActual = (lista: readonly string[], actual: string | null) =>
  actual && !lista.includes(actual) ? [actual, ...lista] : [...lista];

const selectCls = "h-12 w-full rounded-md border border-input bg-card px-3 text-base";

export function ClienteForm({ inicial, guardando, textoBoton, onSubmit }: {
  inicial?: Cliente; guardando: boolean; textoBoton: string; onSubmit: (v: ClienteInput) => void;
}) {
  const [v, setV] = useState<ClienteInput>(() => {
    if (!inicial) return VACIO;
    const { nombre_apellido, telefono, correo, direccion, distrito, tipo, estado, procedencia, observaciones, maps_url, latitud, longitud } = inicial;
    return { nombre_apellido, telefono, correo, direccion, distrito, tipo, estado, procedencia, observaciones, maps_url, latitud, longitud };
  });
  const [ubicando, setUbicando] = useState(false);
  const set = <K extends keyof ClienteInput>(k: K, val: ClienteInput[K]) => setV((p) => ({ ...p, [k]: val }));
  const txt = (k: "correo" | "direccion" | "observaciones") => ({
    value: v[k] ?? "", onChange: (e: { target: { value: string } }) => set(k, e.target.value || null),
  });

  function ubicar() {
    if (!navigator.geolocation) { toast.error("Tu navegador no permite ubicación"); return; }
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setV((x) => ({ ...x, latitud: p.coords.latitude, longitud: p.coords.longitude })); setUbicando(false); },
      () => { toast.error("No se pudo obtener tu ubicación. Activa el GPS y da permiso."); setUbicando(false); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const tel = normalizarTelefono(v.telefono);
    if (!v.nombre_apellido.trim()) { toast.error("Ingresa el nombre"); return; }
    if (!telefonoValido(tel)) { toast.error("Revisa el teléfono: debe tener entre 6 y 12 dígitos"); return; }
    onSubmit({ ...v, nombre_apellido: v.nombre_apellido.trim(), telefono: tel });
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="nombre">Nombre y apellido *</Label>
        <Input id="nombre" required className="h-12 text-base" value={v.nombre_apellido} onChange={(e) => set("nombre_apellido", e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="telefono">Teléfono / celular *</Label>
        <Input id="telefono" required type="tel" inputMode="numeric" placeholder="987654321" className="h-12 text-base" value={v.telefono} onChange={(e) => set("telefono", e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="correo">Correo</Label>
        <Input id="correo" type="email" className="h-12 text-base" {...txt("correo")} />
      </div>
      <div className="space-y-2">
        <Label>🧭 Procedencia del contacto</Label>
        <div className="grid grid-cols-3 gap-2">
          {PROCEDENCIAS.map((p) => (
            <button key={p} type="button" onClick={() => set("procedencia", p)}
              className={`min-h-11 rounded-lg border px-1 py-1 text-sm font-medium leading-tight ${v.procedencia === p ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{eProc(p)} {p}</button>
          ))}
        </div>
        {v.procedencia && !(PROCEDENCIAS as readonly string[]).includes(v.procedencia) && (
          <p className="text-xs text-muted-foreground">En tu Airtable dice "{v.procedencia}". Elige una de arriba para cambiarla.</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="tipo">Tipo</Label>
          <select id="tipo" className={selectCls} value={v.tipo ?? ""} onChange={(e) => set("tipo", e.target.value || null)}>
            <option value="">—</option>
            {conActual(TIPOS_CLIENTE, v.tipo).map((t) => <option key={t} value={t}>{t.trim()}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="estado">Etapa comercial</Label>
          <select id="estado" className={selectCls} value={v.estado ?? ""} onChange={(e) => set("estado", e.target.value || null)}>
            <option value="">—</option>
            {conActual(ESTADOS, v.estado).map((t) => <option key={t} value={t}>{t.trim()}</option>)}
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="direccion">Dirección</Label>
        <Input id="direccion" className="h-12 text-base" {...txt("direccion")} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="distrito">Distrito</Label>
        <select id="distrito" className={selectCls} value={v.distrito ?? ""} onChange={(e) => set("distrito", e.target.value || null)}>
          <option value="">—</option>
          {conActual(DISTRITOS, v.distrito).map((d) => <option key={d} value={d}>{d.trim()}</option>)}
        </select>
      </div>
      <div className="space-y-2">
        <Label>Ubicación</Label>
        <Button type="button" variant="secondary" className="h-12 w-full text-base" onClick={ubicar} disabled={ubicando}>
          <LocateFixed className="h-5 w-5" /> {ubicando ? "Buscando…" : "Usar mi ubicación actual"}
        </Button>
        <MapaSelector lat={v.latitud} lng={v.longitud} color={colorEstado(v.estado)}
          onChange={(lat, lng) => setV((x) => ({ ...x, latitud: lat, longitud: lng }))} className="h-64 w-full overflow-hidden rounded-xl border" />
        {v.latitud == null && v.maps_url && (
          <p className="text-xs text-muted-foreground">Ya tiene un link de Google Maps guardado. Si pones el pin, se reemplaza.</p>
        )}
        <p className="text-xs text-muted-foreground">
          {v.latitud != null ? `Pin: ${v.latitud.toFixed(5)}, ${v.longitud?.toFixed(5)} · Arrastra o toca el mapa para corregir` : "Toca el mapa para poner el pin"}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="obs">Observación</Label>
        <Textarea id="obs" rows={4} className="text-base" {...txt("observaciones")} />
      </div>
      <Button type="submit" disabled={guardando} className="h-14 w-full bg-gold text-lg text-gold-foreground hover:bg-gold/90">
        {guardando ? "Guardando…" : textoBoton}
      </Button>
    </form>
  );
}
