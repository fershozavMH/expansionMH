import { activar } from "@/server/activacion";
import { cuerpo, error, json, mismoOrigen } from "@/server/api";
import { activacion } from "@/server/validacion";

export async function POST(req: Request) {
  if (!mismoOrigen(req)) return error(403, "origen no permitido");
  const s = activacion.safeParse(await cuerpo(req));
  if (!s.success) return error(400, "Usa una contraseña de al menos 10 caracteres.");
  try {
    return (await activar(s.data.token, s.data.clave)) ? json({ ok: true }) : error(400, "Esta liga ya se usó o venció. Pide una nueva.");
  } catch (e) {
    console.error("POST /api/sesion/activar:", e);
    return error(500, "No se pudo guardar. Intenta de nuevo.");
  }
}
