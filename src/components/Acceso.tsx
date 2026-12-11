"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import css from "@/app/acceso.module.css";

/* eslint-disable @next/next/no-img-element -- logotipos SVG */
export function Hoja({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <main className={css.hoja}><div className={css.caja}>
    <div><img className={`${css.logo} ${css.oscuro}`} src="/img/xpansion-logo-o-oscuro.svg" alt="Xpansión · Machinery Hunters" width="1262" height="338" />
      <img className={`${css.logo} ${css.claro}`} src="/img/xpansion-logo-o-claro.svg" alt="Xpansión · Machinery Hunters" width="1262" height="338" /></div>
    <h1>{titulo}</h1>{children}</div></main>;
}

function useEnvio(ruta: string) {
  const [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  async function enviar(datos: object) {
    setError(""); setOcupado(true);
    try {
      const r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
      if (r.ok) return true;
      setError((await r.json().catch(() => null))?.error || "No se pudo continuar. Intenta de nuevo.");
    } catch { setError("Sin conexión. Revisa tu internet e intenta de nuevo."); }
    setOcupado(false);
    return false;
  }
  return { error, setError, ocupado, enviar };
}

export function FormEntrar({ lista }: { lista: boolean }) {
  const { error, ocupado, enviar } = useEnvio("/api/sesion");
  async function alEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await enviar({ correo: f.get("correo"), clave: f.get("clave") })) window.location.replace("/");
  }
  return <form method="post" onSubmit={alEnviar}>
    {lista && <p className={css.nota} role="status">Tu contraseña quedó guardada. Ya puedes entrar.</p>}
    <label>Correo<input name="correo" type="email" autoComplete="username" required autoFocus /></label>
    <label>Contraseña<input name="clave" type="password" autoComplete="current-password" required /></label>
    {error && <p className={css.error} role="alert">{error}</p>}
    <button className="btn primary" type="submit" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
    <p className={css.nota}>¿Olvidaste tu contraseña? Pide una liga nueva a quien administra el Pipeline.</p>
  </form>;
}

export function FormActivar({ minimo }: { minimo: number }) {
  const { error, setError, ocupado, enviar } = useEnvio("/api/sesion/activar");
  async function alEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), clave = String(f.get("clave"));
    // el token va después de "#": así no queda en los registros del servidor
    const token = window.location.hash.slice(1);
    if (!token) return setError("La liga está incompleta. Ábrela tal como te la enviaron.");
    if (clave.length < minimo) return setError(`Usa una contraseña de al menos ${minimo} caracteres.`);
    if (clave !== f.get("repite")) return setError("Las contraseñas no coinciden.");
    if (await enviar({ token, clave })) window.location.replace("/entrar?lista=1");
  }
  return <form method="post" onSubmit={alEnviar}>
    <p className={css.nota}>Elige la contraseña con la que vas a entrar. Mínimo {minimo} caracteres.</p>
    <label>Contraseña<input name="clave" type="password" autoComplete="new-password" required autoFocus /></label>
    <label>Repite la contraseña<input name="repite" type="password" autoComplete="new-password" required /></label>
    {error && <p className={css.error} role="alert">{error}</p>}
    <button className="btn primary" type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar contraseña"}</button>
  </form>;
}
