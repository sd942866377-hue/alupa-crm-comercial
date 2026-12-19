import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { equipoQuery, type Cliente } from "@/components/crm/data";
import { useYo } from "@/App";

/** Muestra quién lleva al cliente. El jefe o el supervisor pueden pasárselo a otro vendedor. */
export function Vendedor({ c }: { c: Cliente }) {
  const qc = useQueryClient();
  const { data: yo } = useYo();
  const lider = yo && yo.rol !== "vendedor";
  const equipo = useQuery({ ...equipoQuery(), enabled: !!lider });
  const pasar = useMutation({
    mutationFn: (v: string) => api("asignar", { method: "POST", body: { clientes: [c.id], vendedor_id: v || null } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["clientes"] }); toast.success("Cliente asignado"); },
    onError: (e) => toast.error(mensajeError(e)),
  });
  if (!lider) return null;
  const activos = (equipo.data ?? []).filter((m) => m.activo);
  return (
    <label className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm">
      <span className="text-muted-foreground">Vendedor:</span>
      <select className="h-10 rounded-lg border bg-card px-2 text-base" value={c.vendedor_id ?? ""} disabled={pasar.isPending}
        onChange={(e) => pasar.mutate(e.target.value)}>
        <option value="">Sin vendedor</option>
        {activos.map((m) => <option key={m.id} value={m.id}>{m.nombre}{m.id === yo.id ? " (yo)" : ""}</option>)}
        {c.vendedor_id && !activos.some((m) => m.id === c.vendedor_id) && <option value={c.vendedor_id}>{c.vendedor ?? "Otro"}</option>}
      </select>
    </label>
  );
}
