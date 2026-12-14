import * as z from "zod";
import { conSesion, cuerpo, error, json } from "@/server/api";
import { crmConfigurado, detalleDe, existeContacto } from "@/server/crm";
import { ligar, vinculoDe } from "@/server/crmVinculos";
import { pool } from "@/server/db";
import { esId } from "@/server/validacion";
import type { DetalleCRM } from "@/lib/crm";

type Ctx = RouteContext<"/api/crm/registro/[id]">;
const vacio = { contacto: null, oportunidades: [], tareas: [], citas: [], notas: [], conversaciones: [] };
const existe = async (id: string) => !!(await pool().query("select 1 from oportunidades where id = $1", [id])).rowCount;

/** Lo que el CRM tiene del contacto ligado a este registro: conversaciones, notas, tareas, citas y oportunidades. */
export const GET = conSesion(async (_req, _u, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!esId(id) || !(await existe(id))) return error(404, "registro no encontrado");
  if (!crmConfigurado()) return json({ configurado: false, vinculo: null, ...vacio } satisfies DetalleCRM);
  const v = await vinculoDe(id);
  const vinculo = v ? { origen: v.origen, contactoId: v.contacto_id } : null;
  const d = v?.contacto_id ? await detalleDe(v.contacto_id) : null;
  return json({ configurado: true, vinculo, ...(d || vacio) } satisfies DetalleCRM);
});

const pedido = z.object({ contacto: z.string().regex(/^[\w-]{6,64}$/).nullable() });
/** Liga el registro a un contacto elegido a mano, o lo desliga (contacto: null). */
export const PUT = conSesion(async (req, u, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!esId(id) || !(await existe(id))) return error(404, "registro no encontrado");
  if (!crmConfigurado()) return error(503, "El CRM no está configurado.");
  const p = pedido.safeParse(await cuerpo(req));
  if (!p.success) return error(400, "Pedido inválido.");
  if (p.data.contacto && !(await existeContacto(p.data.contacto))) return error(400, "Ese contacto no existe en el CRM.");
  return (await ligar(u.id, id, p.data.contacto)) ? json({ ok: true }) : error(400, "No se pudo ligar el contacto.");
});
