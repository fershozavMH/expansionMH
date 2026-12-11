import { cuerpo, error, json, mismoOrigen } from "@/server/api";
import { cerrarSesion, entrar } from "@/server/sesion";
import { credenciales } from "@/server/validacion";

export async function POST(req: Request) {
  if (!mismoOrigen(req)) return error(403, "origen no permitido");
  const s = credenciales.safeParse(await cuerpo(req));
  if (!s.success) return error(401, "Correo o contraseña incorrectos.");
  try {
    const r = await entrar(s.data.correo, s.data.clave);
    if (r === "bloqueado") return error(429, "Demasiados intentos. Espera 15 minutos y vuelve a probar.");
    return r === "ok" ? json({ ok: true }) : error(401, "Correo o contraseña incorrectos.");
  } catch (e) {
    console.error("POST /api/sesion:", e);
    return error(500, "No se pudo iniciar sesión. Intenta de nuevo.");
  }
}

export async function DELETE(req: Request) {
  if (!mismoOrigen(req)) return error(403, "origen no permitido");
  await cerrarSesion();
  return json({ ok: true });
}
