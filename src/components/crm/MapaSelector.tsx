import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";
import { cargarLeaflet, iconoPin, TILE_ATTR, TILE_URL } from "@/lib/leaflet-loader";
import { CENTRO_LIMA_NORTE } from "@/lib/crm";

type Props = {
  lat: number | null;
  lng: number | null;
  color: string;
  onChange?: (lat: number, lng: number) => void;
  className?: string;
};

/** Mapa con un pin. Si hay onChange, tocar o arrastrar mueve el pin. */
export function MapaSelector({ lat, lng, color, onChange, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markerRef = useRef<Leaflet.Marker | null>(null);
  const LRef = useRef<typeof Leaflet | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const editable = !!onChange;
  const posRef = useRef({ lat, lng, color });
  posRef.current = { lat, lng, color };

  function sincronizar() {
    const L = LRef.current, map = mapRef.current;
    const { lat, lng, color } = posRef.current;
    if (!L || !map) return;
    if (lat == null || lng == null) { markerRef.current?.remove(); markerRef.current = null; return; }
    if (!markerRef.current) {
      const m = L.marker([lat, lng], { draggable: editable, icon: iconoPin(L, color) }).addTo(map);
      m.on("dragend", () => { const p = m.getLatLng(); onChangeRef.current?.(p.lat, p.lng); });
      markerRef.current = m;
      map.setView([lat, lng], Math.max(map.getZoom(), 16));
    } else {
      markerRef.current.setLatLng([lat, lng]);
      markerRef.current.setIcon(iconoPin(L, color));
      if (!map.getBounds().contains([lat, lng])) map.setView([lat, lng]);
    }
  }

  useEffect(() => {
    let cancel = false;
    cargarLeaflet().then((L) => {
      if (cancel || !ref.current) return;
      LRef.current = L;
      const { lat, lng } = posRef.current;
      const map = L.map(ref.current, {
        zoomControl: editable, dragging: editable, scrollWheelZoom: false, touchZoom: editable, doubleClickZoom: editable,
      }).setView(lat != null && lng != null ? [lat, lng] : CENTRO_LIMA_NORTE, lat != null ? 16 : 12);
      L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(map);
      if (editable) map.on("click", (e) => onChangeRef.current?.(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
      sincronizar();
    });
    return () => { cancel = true; mapRef.current?.remove(); mapRef.current = null; markerRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(sincronizar, [lat, lng, color]);

  return <div ref={ref} className={className ?? "h-56 w-full overflow-hidden rounded-xl border"} />;
}
