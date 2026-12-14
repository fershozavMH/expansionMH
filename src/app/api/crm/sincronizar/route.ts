import * as z from "zod";
import { conSesion, cuerpo, error, json } from "@/server/api";
import { crmConfigurado } from "@/server/crm";
import { sincronizarLote } from "@/server/crmVinculos";

export const maxDuration = 60;
const pedido = z.object({ desde: z.number().int().min(0).max(100_000) });

/** Sincroniza un lote; la pantalla pide el siguiente hasta terminar, así ninguna llamada dura demasiado. */
export const POST = conSesion(async req => {
  if (!crmConfigurado()) return error(503, "El CRM no está configurado.");
  const p = pedido.safeParse(await cuerpo(req));
  if (!p.success) return error(400, "Pedido inválido.");
  return json(await sincronizarLote(p.data.desde));
});
