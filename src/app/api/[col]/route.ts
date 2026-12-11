import { conSesion, cuerpo, error, json } from "@/server/api";
import { agregar } from "@/server/datos";
import { esColeccion, esquemas, queFallo } from "@/server/validacion";

export const POST = conSesion(async (req, u, ctx: RouteContext<"/api/[col]">) => {
  const { col } = await ctx.params;
  if (!esColeccion(col)) return error(404, "no encontrado");
  const b = await cuerpo(req), varios = Array.isArray(b);
  const s = esquemas[col].nuevo.array().max(10_000).safeParse(varios ? b : [b]);
  if (!s.success) return error(400, queFallo(s.error));
  const ids = s.data.length ? await agregar(u.id, col, s.data) : [];
  return json(varios ? { ids } : { id: ids[0] }, 201);
});
