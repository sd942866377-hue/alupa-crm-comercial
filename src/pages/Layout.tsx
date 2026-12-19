import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Home, LogOut, Map, PlusCircle, Search, UserCog, Users } from "lucide-react";
import { useSesion, useYo } from "@/App";

const NAV = [
  { to: "/inicio", label: "Inicio", Icon: Home },
  { to: "/clientes", label: "Clientes", Icon: Users },
  { to: "/mapa", label: "Mapa", Icon: Map },
  { to: "/nuevo", label: "Nuevo", Icon: PlusCircle },
];
const EQUIPO = { to: "/equipo", label: "Equipo", Icon: UserCog };

export default function Layout() {
  const navigate = useNavigate();
  const sesion = useSesion();
  const { data: yo } = useYo();
  const nav = yo && yo.rol !== "vendedor" ? [...NAV, EQUIPO] : NAV;
  function salir() {
    sesion.salir();
    navigate("/auth", { replace: true });
  }
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-background">
      <header className="sticky top-0 z-[1000] flex items-center justify-between bg-primary px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-primary-foreground">
        <span className="flex items-center gap-2">
          <img src="/alupa-icon.jpg" alt="" className="h-10 w-10 rounded-xl" />
          <span className="leading-tight">
            <span className="flex items-center text-lg font-extrabold">@lu<span className="text-gold">P</span><Search className="ml-0.5 h-5 w-5 stroke-[3] text-[#4da3ff]" aria-label="lupa" /></span>
            <span className="block text-[10px] font-semibold tracking-[0.25em] text-primary-foreground/70">{yo ? `${yo.nombre.split(" ")[0]} · ${yo.rol}`.toUpperCase() : "CRM COMERCIAL"}</span>
          </span>
        </span>
        <button onClick={salir} className="flex h-10 items-center gap-1 rounded-lg px-3 text-sm text-primary-foreground/80">
          <LogOut className="h-4 w-4" /> Cerrar sesión
        </button>
      </header>
      <main className="flex-1 px-4 pb-28 pt-4"><Outlet /></main>
      <nav className={`fixed inset-x-0 bottom-0 z-[1000] mx-auto grid max-w-xl border-t ${nav.length === 5 ? "grid-cols-5" : "grid-cols-4"} bg-card pb-[env(safe-area-inset-bottom)]`}>
        {nav.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to}
            className={({ isActive }) => `flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${isActive ? "text-primary [&_svg]:text-gold" : "text-muted-foreground"}`}>
            <Icon className="h-6 w-6" />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
