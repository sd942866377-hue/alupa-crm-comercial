import { colorEstado } from "@/lib/crm";

export function EstadoBadge({ estado }: { estado: string | null }) {
  if (!estado) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
      style={{ color: colorEstado(estado), borderColor: colorEstado(estado) }}>
      <span className="h-2 w-2 rounded-full" style={{ background: colorEstado(estado) }} />
      {estado.trim()}
    </span>
  );
}
