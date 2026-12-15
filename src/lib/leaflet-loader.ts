export async function cargarLeaflet() {
  const mod = await import("leaflet");
  return mod.default;
}
export function iconoPin(L: typeof import("leaflet"), color: string) {
  return L.divIcon({
    className: "",
    html: `<span class="crm-pin" style="background:${color}"></span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });
}
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTR = "© OpenStreetMap contributors";
