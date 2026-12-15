import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSesion } from "@/App";

export default function Auth() {
  const navigate = useNavigate();
  const { activa, entrar } = useSesion();
  const [clave, setClave] = useState("");
  const [cargando, setCargando] = useState(false);

  if (activa) return <Navigate to="/inicio" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setCargando(true);
    try {
      const { token } = await api<{ token: string }>("login", { method: "POST", body: { clave } });
      entrar(token);
      navigate("/inicio", { replace: true });
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-primary px-6 py-10 text-primary-foreground">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <img src="/alupa-icon.jpg" alt="" className="h-28 w-28 rounded-3xl shadow-xl ring-1 ring-white/15" />
          <h1 className="text-5xl font-extrabold tracking-tight">@lu<span className="text-gold">P</span>@</h1>
          <div className="flex items-center gap-3">
            <span className="h-0.5 w-8 rounded bg-gradient-to-r from-[#1e7bff] to-[#ea4335]" />
            <span className="text-sm font-semibold tracking-[0.35em]">CRM COMERCIAL</span>
            <span className="h-0.5 w-8 rounded bg-gradient-to-r from-[#fbbc05] to-[#34a853]" />
          </div>
          <p className="text-primary-foreground/80">Del campo a la <span className="font-semibold italic text-[#22d3ee]">inteligencia comercial</span></p>
        </div>
        <form onSubmit={enviar} className="space-y-4 rounded-2xl bg-card p-6 text-card-foreground shadow-xl">
          <div className="space-y-2">
            <Label htmlFor="clave">Clave de la app</Label>
            <Input id="clave" type="password" required autoComplete="current-password" className="h-12 text-base" value={clave} onChange={(e) => setClave(e.target.value)} />
            <p className="text-xs text-muted-foreground">Tus clientes se leen y guardan en tu CRM de Airtable.</p>
          </div>
          <Button type="submit" disabled={cargando} className="h-12 w-full text-base">
            {cargando ? "Un momento…" : "Ingresar"}
          </Button>
        </form>
      </div>
    </div>
  );
}
