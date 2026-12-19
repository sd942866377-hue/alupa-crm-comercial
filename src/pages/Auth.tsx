import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, type Sesion } from "@/lib/api";
import { mensajeError } from "@/lib/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search } from "lucide-react";
import { useSesion } from "@/App";

function CampoClave({ id, valor, cambiar, nueva }: { id: string; valor: string; cambiar: (v: string) => void; nueva?: boolean }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={ver ? "text" : "password"} required minLength={nueva ? 8 : undefined}
        autoComplete={nueva ? "new-password" : "current-password"} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        className="h-12 pr-14 text-base" value={valor} onChange={(e) => cambiar(e.target.value)} />
      <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar clave" : "Ver clave"}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-2xl">
        {ver ? "🙈" : "👁️"}
      </button>
    </div>
  );
}

export default function Auth() {
  const navigate = useNavigate();
  const { activa, entrar } = useSesion();
  const [modo, setModo] = useState<"entrar" | "primera">("entrar");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [clave2, setClave2] = useState("");
  const [cargando, setCargando] = useState(false);
  const [ayuda, setAyuda] = useState(false);

  if (activa) return <Navigate to="/inicio" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (modo === "primera" && clave.trim() !== clave2.trim()) { toast.error("Las dos claves no son iguales."); return; }
    setCargando(true);
    try {
      const s = modo === "entrar"
        ? await api<Sesion>("login", { method: "POST", body: { correo: correo.trim(), clave: clave.trim() } })
        : await api<Sesion>("registro", { method: "POST", body: { codigo: codigo.trim(), nombre: nombre.trim(), correo: correo.trim(), clave: clave.trim() } });
      entrar(s);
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
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1 text-sm font-semibold">
            <button type="button" onClick={() => setModo("entrar")} className={`h-10 rounded-lg ${modo === "entrar" ? "bg-card shadow" : "text-muted-foreground"}`}>Ingresar</button>
            <button type="button" onClick={() => setModo("primera")} className={`h-10 rounded-lg ${modo === "primera" ? "bg-card shadow" : "text-muted-foreground"}`}>Primera vez</button>
          </div>

          {modo === "primera" && (
            <>
              <p className="text-sm text-muted-foreground">Crea tu cuenta de jefe con el código de tu empresa. Solo se hace una vez.</p>
              <div className="space-y-2">
                <Label htmlFor="codigo">Código de tu empresa</Label>
                <Input id="codigo" required autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="h-12 text-base uppercase tracking-widest"
                  value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nombre">Tu nombre y apellido</Label>
                <Input id="nombre" required autoComplete="name" className="h-12 text-base" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="correo">{modo === "entrar" ? "Correo o usuario" : "Tu correo"}</Label>
            <Input id="correo" required type={modo === "primera" ? "email" : "text"} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              inputMode="email" className="h-12 text-base" value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="clave">{modo === "entrar" ? "Clave" : "Crea tu clave (mínimo 8 letras o números)"}</Label>
            <CampoClave id="clave" valor={clave} cambiar={setClave} nueva={modo === "primera"} />
          </div>
          {modo === "primera" && (
            <div className="space-y-2">
              <Label htmlFor="clave2">Repite tu clave</Label>
              <CampoClave id="clave2" valor={clave2} cambiar={setClave2} nueva />
            </div>
          )}
          <p className="text-xs text-muted-foreground">Toca 👁️ para ver lo que escribes. Revisa mayúsculas y minúsculas.</p>

          <Button type="submit" disabled={cargando} className="h-12 w-full text-base">
            {cargando ? "Un momento…" : modo === "entrar" ? "Ingresar" : "Crear mi cuenta"}
          </Button>
          {modo === "entrar" && (
            <>
              <button type="button" onClick={() => setAyuda((a) => !a)} className="w-full text-center text-sm font-semibold text-primary underline">
                🔑 ¿Olvidaste tu clave?
              </button>
              {ayuda && (
                <div className="space-y-1 rounded-xl bg-muted p-3 text-sm">
                  <p>Si eres vendedor o supervisor, pídele a tu jefe que te ponga una clave nueva desde <b>Equipo</b>.</p>
                  <p>Si eres el jefe, escríbele a quien te dio el código de tu empresa.</p>
                </div>
              )}
            </>
          )}
        </form>
      </div>
    </div>
  );
}
