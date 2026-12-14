"use client";
import { SIN_SESION } from "./useDatos";

/** Llamadas a las rutas del CRM de la propia app (nunca directo a HighLevel). */
export async function pedirCRM<T>(ruta: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch("/api/crm" + ruta, { method, cache: "no-store", ...(body !== undefined ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  if (r.status === 401) throw new Error(SIN_SESION);
  const j = await r.json().catch(() => null) as (T & { error?: string }) | null;
  if (!r.ok) throw new Error(j?.error || "El CRM no respondió. Intenta de nuevo en un momento.");
  return j as T;
}
