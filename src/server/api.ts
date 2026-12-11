import { usuarioActual, type Usuario } from "./sesion";
import { limpiar } from "./validacion";

const MAX_CUERPO = 4_500_000; // el mismo límite que pone Vercel

export const json = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
export const error = (status: number, mensaje: string) => json({ error: mensaje }, status);

/** Los cambios solo se aceptan si la petición sale de nuestra propia página. */
export function mismoOrigen(req: Request) {
  try { return new URL(req.headers.get("origin") || "").host === req.headers.get("host"); } catch { return false; }
}
export async function cuerpo(req: Request): Promise<unknown> {
  try {
    const texto = await req.text();
    return texto.length > MAX_CUERPO ? undefined : limpiar(JSON.parse(texto));
  } catch { return undefined; }
}

/** Envuelve una ruta: exige sesión vigente y, si modifica datos, que venga del mismo origen. */
export function conSesion<C>(fn: (req: Request, usuario: Usuario, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      if (req.method !== "GET" && !mismoOrigen(req)) return error(403, "origen no permitido");
      const u = await usuarioActual();
      return u ? await fn(req, u, ctx) : error(401, "sesión no iniciada");
    } catch (e) {
      console.error(`${req.method} ${new URL(req.url).pathname}:`, e);
      return error(500, "error del servidor");
    }
  };
}
