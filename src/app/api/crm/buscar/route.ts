import { conSesion, error, json } from "@/server/api";
import { buscarContactos, crmConfigurado } from "@/server/crm";

/** Candidatos del CRM para ligar un registro a mano (por nombre, teléfono o empresa). */
export const GET = conSesion(async req => {
  if (!crmConfigurado()) return error(503, "El CRM no está configurado.");
  const q = (new URL(req.url).searchParams.get("q") || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80);
  if (q.length < 3) return error(400, "Escribe al menos 3 letras.");
  return json(await buscarContactos(q));
});
