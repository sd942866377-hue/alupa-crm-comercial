import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search } from "lucide-react";
import { useSesion } from "@/App";

export default function Auth() {
  const navigate = useNavigate();
  const { activa, entrar } = useSesion();
  const [clave, setClave] = useState("");
  const [cargando, setCargando] = useState(false);
  const [ver, setVer] = useState(false);
  const [ayuda, setAyuda] = useState(false);

  if (activa) return <Navigate to="/inicio" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setCargando(true);
    try {
      const { token } = await api<{ token: string }>("login", { method: "POST", body: { clave: clave.trim() } });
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
          <h1 className="flex items-center text-5xl font-extrabold tracking-tight">@lu<span className="text-gold">P</span><Search className="ml-1 h-11 w-11 stroke-[3] text-[#4da3ff]" aria-label="lupa" /></h1>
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
            <div className="relative">
              <Input id="clave" type={ver ? "text" : "password"} required autoComplete="current-password"
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
                className="h-12 pr-14 text-base" value={clave} onChange={(e) => setClave(e.target.value)} />
              <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar clave" : "Ver clave"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-2xl">
                {ver ? "🙈" : "👁️"}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">Toca 👁️ para ver lo que escribes. Revisa mayúsculas y minúsculas.</p>
            <p className="text-xs text-muted-foreground">Tus clientes se leen y guardan en tu CRM de Airtable.</p>
          </div>
          <Button type="submit" disabled={cargando} className="h-12 w-full text-base">
            {cargando ? "Un momento…" : "Ingresar"}
          </Button>
          <button type="button" onClick={() => setAyuda((a) => !a)} className="w-full text-center text-sm font-semibold text-primary underline">
            🔑 ¿Olvidaste tu clave?
          </button>
          {ayuda && (
            <div className="space-y-1 rounded-xl bg-muted p-3 text-sm">
              <p>1. Abre tu Airtable, base <b>CRM Prosegur - Henry</b>.</p>
              <p>2. Entra a la tabla <b>Clave de la app</b>.</p>
              <p>3. En la columna <b>Clave nueva</b> escribe una clave nueva (mínimo 4 letras o números).</p>
              <p>4. Vuelve aquí y entra con esa clave.</p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
