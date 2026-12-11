import { conSesion, cuerpo, error, json } from "@/server/api";
import { actualizar, eliminar } from "@/server/datos";
import { esColeccion, esId, esquemas, queFallo } from "@/server/validacion";

type Ctx = RouteContext<"/api/[col]/[id]">;

export const PATCH = conSesion(async (req, u, ctx: Ctx) => {
  const { col, id } = await ctx.params;
  if (!esColeccion(col) || !esId(id)) return error(404, "no encontrado");
  const s = esquemas[col].cambio.safeParse(await cuerpo(req));
  if (!s.success) return error(400, queFallo(s.error));
  return (await actualizar(u.id, col, id, s.data)) ? json({ ok: true }) : error(404, "registro no encontrado");
});

export const DELETE = conSesion(async (_req, u, ctx: Ctx) => {
  const { col, id } = await ctx.params;
  if (!esColeccion(col) || !esId(id)) return error(404, "no encontrado");
  return (await eliminar(u.id, col, id)) ? new Response(null, { status: 204 }) : error(404, "registro no encontrado");
});
