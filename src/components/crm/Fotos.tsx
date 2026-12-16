import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ConfirmarDialogo } from "@/components/ui/alert-dialog";
import type { Foto } from "@/components/crm/data";
import { mensajeError } from "@/lib/crm";

/** Achica la foto del celular para que suba rápido (máximo 1600 px de lado). */
async function achicar(archivo: File): Promise<string> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error("No se pudo leer la foto"));
      i.src = url;
    });
    const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL("image/jpeg", 0.82).split(",")[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Fotos({ clienteId, fotos }: { clienteId: string; fotos: Foto[] }) {
  const qc = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const refrescar = () => { qc.invalidateQueries({ queryKey: ["clientes", clienteId] }); qc.invalidateQueries({ queryKey: ["clientes"] }); };

  const subir = useMutation({
    mutationFn: async (archivo: File) => {
      const file = await achicar(archivo);
      const hoy = new Date().toISOString().slice(0, 10);
      await api("foto_subir", { method: "POST", params: { id: clienteId }, body: { contentType: "image/jpeg", file, filename: `foto-${hoy}.jpg` } });
    },
    onSuccess: () => { refrescar(); toast.success("Foto guardada"); },
    onError: (e) => toast.error(mensajeError(e)),
  });
  const quitar = useMutation({
    mutationFn: (foto: string) => api("foto_quitar", { method: "DELETE", params: { id: clienteId, foto } }),
    onSuccess: () => { refrescar(); toast.success("Foto quitada"); },
    onError: (e) => toast.error(mensajeError(e)),
  });

  return (
    <section className="space-y-3 rounded-2xl bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Camera className="h-5 w-5 text-primary" />📸 Fotos ({fotos.length})</h2>
        <Button variant="outline" className="h-11" disabled={subir.isPending} onClick={() => entrada.current?.click()}>
          <ImagePlus className="h-5 w-5" />{subir.isPending ? "Subiendo…" : "Agregar"}
        </Button>
      </div>
      <input ref={entrada} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) subir.mutate(f); e.target.value = ""; }} />
      {fotos.length === 0 && <p className="text-sm text-muted-foreground">Toma una foto de la fachada o de la cotización y queda guardada en tu Airtable.</p>}
      {fotos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {fotos.map((f) => (
            <div key={f.id} className="relative">
              <a href={f.url} target="_blank" rel="noreferrer">
                <img src={f.mini} alt={f.nombre} className="aspect-square w-full rounded-lg object-cover" loading="lazy" />
              </a>
              <ConfirmarDialogo
                trigger={<button type="button" aria-label="Quitar foto" className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"><X className="h-4 w-4" /></button>}
                titulo="¿Quitar esta foto?"
                descripcion="Se quitará de la ficha del cliente en tu Airtable."
                textoAccion="Sí, quitar"
                onConfirmar={() => quitar.mutate(f.id)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
