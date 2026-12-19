import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { Button } from "@/components/ui/button";
import { useYo } from "@/App";

type Paso = { fase: string; offset?: string; hechos: number };
const NOMBRE: Record<string, string> = { clientes: "Clientes", contactos: "Historial de visitas, llamadas y WhatsApp", fotos: "Fotos" };

/** Copia única de tus clientes de Airtable a la base nueva. Se puede repetir sin duplicar nada. */
export default function Importar() {
  const qc = useQueryClient();
  const { data: yo } = useYo();
  const [cuenta, setCuenta] = useState<Record<string, number>>({ clientes: 0, contactos: 0, fotos: 0 });
  const [fase, setFase] = useState("clientes");
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const corriendo = useRef(false);

  async function correr(desde: string) {
    if (corriendo.current) return;
    corriendo.current = true;
    setError(null);
    let actual = desde;
    let offset: string | undefined;
    try {
      while (actual !== "listo") {
        setFase(actual);
        const r = await api<Paso>("importar", { method: "POST", body: { fase: actual, offset } });
        const f = actual;
        setCuenta((c) => ({ ...c, [f]: (c[f] ?? 0) + (r.hechos ?? 0) }));
        actual = r.fase;
        offset = r.offset;
      }
      setListo(true);
      await qc.invalidateQueries({ queryKey: ["yo"] });
      qc.invalidateQueries({ queryKey: ["clientes"] });
      qc.invalidateQueries({ queryKey: ["contactos"] });
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      corriendo.current = false;
    }
  }

  useEffect(() => {
    if (yo?.rol === "jefe" && yo.importar_airtable) correr("clientes");
    else if (yo) setListo(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yo?.id]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">📦 Trayendo tus clientes</h1>
      <p className="text-muted-foreground">Copio tus clientes de Airtable a tu nueva base. Airtable queda igual, como copia. No cierres la app hasta que termine.</p>
      <section className="space-y-3 rounded-2xl bg-card p-4 shadow-sm">
        {(["clientes", "contactos", "fotos"] as const).map((f) => {
          const orden = ["clientes", "contactos", "fotos", "listo"];
          const hecho = listo || orden.indexOf(fase) > orden.indexOf(f);
          const ahora = !listo && fase === f && !error;
          return (
            <div key={f} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <span className="text-xl">{hecho ? "✅" : ahora ? "⏳" : "⚪"}</span>
              <span className="truncate">{NOMBRE[f]}</span>
              <span className="font-semibold text-primary">{cuenta[f] ?? 0}</span>
            </div>
          );
        })}
      </section>
      {error && (
        <div className="space-y-3 rounded-2xl border-2 border-destructive bg-card p-4">
          <p className="text-sm">Se cortó la copia: {error}</p>
          <Button className="h-12 w-full" onClick={() => correr(fase)}>Seguir copiando</Button>
        </div>
      )}
      {listo && (
        <div className="space-y-3">
          <p className="font-semibold">🎉 Listo. Tus clientes ya están en tu nueva base.</p>
          <Link to="/inicio" replace className="flex h-12 w-full items-center justify-center rounded-lg bg-primary font-medium text-primary-foreground">Ir a mi resumen</Link>
        </div>
      )}
    </div>
  );
}
