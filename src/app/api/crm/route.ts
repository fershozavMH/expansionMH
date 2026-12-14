import { conSesion, json } from "@/server/api";
import { crmConfigurado, ubicacionCRM } from "@/server/crm";
import { leerVinculos } from "@/server/crmVinculos";
import type { EstadoCRM } from "@/lib/crm";

/** Vínculos con el CRM y sus datos ligeros, para la tabla del pipeline. No llama a HighLevel: lee lo guardado en la última sincronización. */
export const GET = conSesion(async () => {
  const estado: EstadoCRM = { configurado: crmConfigurado(), ubicacion: ubicacionCRM(), vinculos: crmConfigurado() ? await leerVinculos() : [] };
  return json(estado);
});
