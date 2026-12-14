import { conSesion, error, json } from "@/server/api";
import { contactosExpansion, crmConfigurado } from "@/server/crm";

/** Contactos del CRM con la etiqueta "expansion"; la pantalla muestra los que aún no están en el pipeline. */
export const GET = conSesion(async () => {
  if (!crmConfigurado()) return error(503, "El CRM no está configurado.");
  return json(await contactosExpansion());
});
