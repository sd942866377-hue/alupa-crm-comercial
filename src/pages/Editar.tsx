import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { ClienteForm, type ClienteInput } from "@/components/crm/ClienteForm";
import { clienteQuery } from "@/components/crm/data";

export default function Editar() {
  const { id = "" } = useParams();
  const { data, isLoading } = useQuery(clienteQuery(id));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const m = useMutation({
    mutationFn: async (v: ClienteInput) => {
      await api("editar", { method: "PATCH", params: { id }, body: v });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      toast.success("Cambios guardados");
      navigate(`/clientes/${id}`);
    },
    onError: (e) => toast.error(mensajeError(e)),
  });
  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!data) return <p>Cliente no encontrado.</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">✏️ Editar cliente</h1>
      <ClienteForm inicial={data} guardando={m.isPending} textoBoton="Guardar cambios" onSubmit={(v) => m.mutate(v)} />
    </div>
  );
}
