"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Datos } from "@/lib/tipos";

export const SIN_SESION = "sin sesión";
const MIN = 60_000;
/** Cada cuánto se pregunta si hay cambios: 4 s mientras alguien la usa; menos si la pantalla quedó abierta sola. Al volver a tocarla se revisa de inmediato. */
const ritmo = (sinUso: number) => (sinUso < 5 * MIN ? 4000 : sinUso < 60 * MIN ? 30_000 : 10 * MIN);
/** El servidor no aceptó los datos; el mensaje dice qué campo revisar. */
export class DatoRechazado extends Error {}

async function llamar(method: string, ruta: string, body?: unknown): Promise<unknown> {
  const opt: RequestInit = { method, cache: "no-store" };
  if (body !== undefined) { opt.headers = { "Content-Type": "application/json" }; opt.body = JSON.stringify(body); }
  const r = await fetch("/api/" + ruta, opt);
  if (r.status === 401) throw new Error(SIN_SESION);
  if (r.status === 400) throw new DatoRechazado(((await r.json().catch(() => null)) as { error?: string } | null)?.error || "No se guardó: revisa los datos.");
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.status === 204 ? null : r.json();
}

/** Base compartida: otras personas pueden escribir, así que se revisa seguido si cambió la versión. */
export function useDatos(sesionVencida: () => void) {
  const [datos, setDatos] = useState<Datos | null>(null), [offline, setOffline] = useState(false);
  const rev = useRef(-1);

  const leer = useCallback(async () => {
    const d = (await llamar("GET", "data")) as Datos;
    if (d.rev < rev.current) return; // llegó tarde: ya hay una versión más nueva en pantalla
    rev.current = d.rev;
    setDatos(d);
  }, []);

  useEffect(() => {
    let vivo = true, reloj = 0, ultimoUso = Date.now();
    async function revisar() {
      window.clearTimeout(reloj);
      if (!document.hidden) {
        try {
          if (rev.current < 0 || ((await llamar("GET", "rev")) as { rev: number }).rev !== rev.current) await leer();
          if (vivo) setOffline(false);
        } catch (e) {
          if (!vivo) return;
          if (e instanceof Error && e.message === SIN_SESION) sesionVencida();
          else setOffline(true);
        }
      }
      if (vivo) { window.clearTimeout(reloj); reloj = window.setTimeout(revisar, ritmo(Date.now() - ultimoUso)); }
    }
    const alVolver = () => { if (!document.hidden) revisar(); };
    const alUsar = () => {
      const dormida = ritmo(Date.now() - ultimoUso) > 4000;
      ultimoUso = Date.now();
      if (dormida) revisar();
    };
    const USO = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];
    revisar();
    USO.forEach(e => window.addEventListener(e, alUsar, { passive: true }));
    document.addEventListener("visibilitychange", alVolver);
    return () => { vivo = false; window.clearTimeout(reloj); USO.forEach(e => window.removeEventListener(e, alUsar)); document.removeEventListener("visibilitychange", alVolver); };
  }, [leer, sesionVencida]);

  return { datos, offline, llamar, leer };
}
