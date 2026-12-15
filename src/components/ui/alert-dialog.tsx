import * as A from "@radix-ui/react-alert-dialog";
import type { ReactNode } from "react";

export function ConfirmarDialogo({ trigger, titulo, descripcion, textoAccion, onConfirmar }: {
  trigger: ReactNode; titulo: string; descripcion: string; textoAccion: string; onConfirmar: () => void;
}) {
  return (
    <A.Root>
      <A.Trigger asChild>{trigger}</A.Trigger>
      <A.Portal>
        <A.Overlay className="fixed inset-0 z-[2000] bg-black/50" />
        <A.Content className="fixed left-1/2 top-1/2 z-[2001] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-card p-6 shadow-xl">
          <A.Title className="text-lg font-semibold">{titulo}</A.Title>
          <A.Description className="mt-2 text-muted-foreground">{descripcion}</A.Description>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <A.Cancel className="h-12 rounded-lg border bg-card font-medium">Cancelar</A.Cancel>
            <A.Action onClick={onConfirmar} className="h-12 rounded-lg bg-destructive font-medium text-destructive-foreground">{textoAccion}</A.Action>
          </div>
        </A.Content>
      </A.Portal>
    </A.Root>
  );
}
