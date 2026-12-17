import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

// Si hay una versión nueva publicada, recarga sola al volver a la app (el celular deja la app abierta en memoria).
if (import.meta.env.PROD) {
  const actual = () => document.querySelector<HTMLScriptElement>('script[src*="/assets/index-"]')?.getAttribute("src") ?? "";
  let revisando = false;
  const revisar = async () => {
    if (revisando || document.visibilityState !== "visible") return;
    const foco = document.activeElement?.tagName;
    if (foco === "INPUT" || foco === "TEXTAREA" || foco === "SELECT") return;
    revisando = true;
    try {
      const r = await fetch(`/inicio?v=${Date.now()}`, { cache: "no-store" });
      const html = await r.text();
      const nuevo = html.match(/\/assets\/index-[^"']+\.js/)?.[0];
      if (nuevo && actual() && nuevo !== actual()) location.reload();
    } catch { /* sin internet: no pasa nada */ } finally {
      revisando = false;
    }
  };
  document.addEventListener("visibilitychange", revisar);
  window.addEventListener("focus", revisar);
  setInterval(revisar, 10 * 60 * 1000);
}
