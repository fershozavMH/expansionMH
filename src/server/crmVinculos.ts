// Vínculos registro ↔ contacto del CRM, guardados en la tabla "crm". Los datos del pipeline no se tocan aquí.
import type { OrigenVinculo, ResumenCRM, VinculoCRM } from "@/lib/crm";
import { telefonosDe } from "@/lib/crm";
import { contactoPorTelefono, resumenDe } from "./crm";
import { pool } from "./db";

type Fila = { registro_id: string; contacto_id: string | null; origen: OrigenVinculo; resumen: ResumenCRM | null; sincronizado: Date };
const aVinculo = (f: Fila): VinculoCRM => ({ registro: f.registro_id, origen: f.origen, resumen: f.resumen, sincronizado: f.sincronizado.toISOString() });

export async function leerVinculos(): Promise<VinculoCRM[]> {
  const r = await pool().query<Fila>("select c.* from crm c join oportunidades o on o.id = c.registro_id");
  return r.rows.map(aVinculo);
}
export async function vinculoDe(registro: string) {
  return (await pool().query<Fila>("select * from crm where registro_id = $1", [registro])).rows[0] || null;
}
async function guardar(registro: string, contacto: string | null, origen: OrigenVinculo, resumen: ResumenCRM | null) {
  await pool().query(
    `insert into crm(registro_id, contacto_id, origen, resumen, sincronizado) values ($1, $2, $3, $4, now())
     on conflict (registro_id) do update set contacto_id = excluded.contacto_id, origen = excluded.origen, resumen = excluded.resumen, sincronizado = now()`,
    [registro, contacto, origen, resumen ? JSON.stringify(resumen) : null]);
}

export const LOTE = 10;
/** Sincroniza un lote de registros, en el orden del pipeline. Los vínculos hechos a mano se respetan; solo se refrescan sus datos. */
export async function sincronizarLote(desde: number) {
  const regs = (await pool().query<{ id: string; tel: string | null }>("select id, datos->>'tel' as tel from oportunidades order by orden")).rows;
  const lote = regs.slice(desde, desde + LOTE);
  const previos = new Map((await pool().query<Fila>("select * from crm where registro_id = any($1)", [lote.map(r => r.id)])).rows.map(f => [f.registro_id, f]));
  const porTel = new Map<string, string | null>(), resumenes = new Map<string, ResumenCRM | null>();
  let ligados = 0;
  for (const r of lote) {
    const previo = previos.get(r.id);
    let contacto: string | null = null, origen: OrigenVinculo = "sin empate";
    if (previo?.origen === "manual") { contacto = previo.contacto_id; origen = "manual"; } // ligado o desligado a mano: la sincronización no lo cambia
    else {
      const tels = telefonosDe(r.tel || ""), clave = tels.join(",");
      if (tels.length) {
        if (!porTel.has(clave)) porTel.set(clave, await contactoPorTelefono(tels));
        contacto = porTel.get(clave) || null;
        if (contacto) origen = "telefono";
      }
    }
    let resumen: ResumenCRM | null = null;
    if (contacto) {
      if (!resumenes.has(contacto)) resumenes.set(contacto, await resumenDe(contacto));
      resumen = resumenes.get(contacto) || null;
      if (resumen) ligados++;
      else if (origen !== "manual") { contacto = null; origen = "sin empate"; } // el contacto ya no existe en el CRM
    }
    await guardar(r.id, contacto, origen, resumen);
  }
  return { procesados: lote.length, ligados, total: regs.length, siguiente: desde + LOTE < regs.length ? desde + LOTE : null };
}

/** Liga a mano, o desliga con contacto = null (y la sincronización ya no lo vuelve a ligar); deja constancia en la bitácora. */
export async function ligar(usuarioId: string, registro: string, contacto: string | null) {
  const resumen = contacto ? await resumenDe(contacto) : null;
  if (contacto && !resumen) return false;
  await guardar(registro, contacto, "manual", resumen);
  await pool().query("insert into bitacora(usuario_id, accion, coleccion, registro_id) values ($1, $2, 'oportunidades', $3)", [usuarioId, contacto ? "ligar crm" : "desligar crm", registro]);
  return true;
}
