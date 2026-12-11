"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Datos } from "@/lib/tipos";

export const SIN_SESION = "sin sesión";
const CADA_MS = 4000;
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

/** Base compartida: otras personas pueden escribir, así que cada 4 s se revisa si cambió la versión. */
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
    let vivo = true, reloj = 0;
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
      if (vivo) { window.clearTimeout(reloj); reloj = window.setTimeout(revisar, CADA_MS); }
    }
    const alVolver = () => { if (!document.hidden) revisar(); };
    revisar();
    document.addEventListener("visibilitychange", alVolver);
    return () => { vivo = false; window.clearTimeout(reloj); document.removeEventListener("visibilitychange", alVolver); };
  }, [leer, sesionVencida]);

  return { datos, offline, llamar, leer };
}
