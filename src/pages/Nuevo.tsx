import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { ClienteForm, type ClienteInput } from "@/components/crm/ClienteForm";

export default function Nuevo() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const m = useMutation({
    mutationFn: async (v: ClienteInput) => {
      const r = await api<{ id: string }>("crear", { method: "POST", body: v });
      return r.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      qc.invalidateQueries({ queryKey: ["contactos"] });
      toast.success("Cliente guardado y visita registrada");
      navigate(`/clientes/${id}`);
    },
    onError: (e) => toast.error(mensajeError(e)),
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">➕ Nuevo cliente</h1>
      <ClienteForm guardando={m.isPending} textoBoton="Guardar cliente" onSubmit={(v) => m.mutate(v)} />
    </div>
  );
}
