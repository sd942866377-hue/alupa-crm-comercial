import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { X } from "lucide-react";
import { clientesQuery, type Cliente } from "@/components/crm/data";
import { EstadoBadge } from "@/components/crm/EstadoBadge";
import { cargarLeaflet, iconoPin, TILE_ATTR, TILE_URL } from "@/lib/leaflet-loader";
import { CENTRO_LIMA_NORTE, colorEstado, ESTADOS } from "@/lib/crm";

export default function Mapa() {
  const { data } = useQuery(clientesQuery());
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const capaRef = useRef<Leaflet.LayerGroup | null>(null);
  const LRef = useRef<typeof Leaflet | null>(null);
  const [listo, setListo] = useState(false);
  const [sel, setSel] = useState<Cliente | null>(null);

  useEffect(() => {
    let cancel = false;
    cargarLeaflet().then((L) => {
      if (cancel || !ref.current) return;
      LRef.current = L;
      const map = L.map(ref.current).setView(CENTRO_LIMA_NORTE, 12);
      L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(map);
      capaRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setListo(true);
    });
    return () => { cancel = true; mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const L = LRef.current, map = mapRef.current, capa = capaRef.current;
    if (!listo || !L || !map || !capa || !data) return;
    capa.clearLayers();
    const puntos: [number, number][] = [];
    for (const c of data) {
      if (c.latitud == null || c.longitud == null) continue;
      puntos.push([c.latitud, c.longitud]);
      L.marker([c.latitud, c.longitud], { icon: iconoPin(L, colorEstado(c.estado)), title: c.nombre_apellido })
        .on("click", () => setSel(c)).addTo(capa);
    }
    if (puntos.length) map.fitBounds(L.latLngBounds(puntos), { padding: [40, 40], maxZoom: 16 });
  }, [listo, data]);

  const sinUbicacion = data?.filter((c) => c.latitud == null).length ?? 0;

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">🗺️ Mapa de clientes</h1>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {ESTADOS.filter((e) => data?.some((c) => c.estado === e)).map((e) => <span key={e} className="flex items-center gap-1"><span className="h-3 w-3 rounded-full" style={{ background: colorEstado(e) }} />{e.trim()}</span>)}
      </div>
      <div className="relative">
        <div ref={ref} className="h-[calc(100vh-15rem)] min-h-80 w-full overflow-hidden rounded-xl border" />
        {sel && (
          <div className="absolute inset-x-2 bottom-2 z-[500] rounded-xl bg-card p-4 shadow-xl">
            <button aria-label="Cerrar" onClick={() => setSel(null)} className="absolute right-2 top-2 p-2 text-muted-foreground"><X className="h-5 w-5" /></button>
            <div className="pr-8 text-lg font-semibold">{sel.nombre_apellido}</div>
            <div className="mb-3 mt-1 flex items-center gap-2 text-sm text-muted-foreground"><EstadoBadge estado={sel.estado} />{sel.distrito}</div>
            <Link to={`/clientes/${sel.id}`} className="flex h-12 items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground">Abrir ficha</Link>
          </div>
        )}
      </div>
      {sinUbicacion > 0 && <p className="text-sm text-muted-foreground">{sinUbicacion} cliente(s) sin pin no aparecen en el mapa. Al editarlos puedes ponerles ubicación.</p>}
    </div>
  );
}
