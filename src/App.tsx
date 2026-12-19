import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { alCerrarSesion, api, sesion as almacen, type Sesion } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import Auth from "@/pages/Auth";
import Layout from "@/pages/Layout";
import Inicio from "@/pages/Inicio";
import Clientes from "@/pages/Clientes";
import Ficha from "@/pages/Ficha";
import Mapa from "@/pages/Mapa";
import Nuevo from "@/pages/Nuevo";
import Editar from "@/pages/Editar";
import Cierres from "@/pages/Cierres";
import Equipo from "@/pages/Equipo";
import Importar from "@/pages/Importar";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

export type Yo = { id: string; nombre: string; rol: "jefe" | "supervisor" | "vendedor"; empresa_id: string; empresa: string; importar_airtable: boolean };
export const yoQuery = { queryKey: ["yo"], queryFn: () => api<Yo>("yo"), staleTime: 5 * 60_000 };
/** Perfil de quien entró (nombre, rol y empresa). */
export const useYo = () => useQuery(yoQuery);

const SesionCtx = createContext<{ activa: boolean; entrar: (s: Sesion) => void; salir: () => void }>({
  activa: false, entrar: () => {}, salir: () => {},
});
export const useSesion = () => useContext(SesionCtx);

function Protegida({ children }: { children: ReactNode }) {
  const { activa } = useSesion();
  if (!activa) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

export default function App() {
  const [activa, setActiva] = useState(() => !!almacen.get());
  useEffect(() => alCerrarSesion(() => { queryClient.clear(); setActiva(false); }), []);
  const entrar = (t: Sesion) => { almacen.set(t); queryClient.clear(); setActiva(true); };
  const salir = () => { almacen.borrar(); queryClient.clear(); setActiva(false); };

  return (
    <SesionCtx.Provider value={{ activa, entrar, salir }}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route element={<Protegida><Layout /></Protegida>}>
              <Route path="/inicio" element={<Inicio />} />
              <Route path="/clientes" element={<Clientes />} />
              <Route path="/cierres" element={<Cierres />} />
              <Route path="/clientes/:id" element={<Ficha />} />
              <Route path="/mapa" element={<Mapa />} />
              <Route path="/nuevo" element={<Nuevo />} />
              <Route path="/editar/:id" element={<Editar />} />
              <Route path="/equipo" element={<Equipo />} />
              <Route path="/importar" element={<Importar />} />
            </Route>
            <Route path="*" element={<Navigate to="/inicio" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-center" richColors />
      </QueryClientProvider>
    </SesionCtx.Provider>
  );
}
