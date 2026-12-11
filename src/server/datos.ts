import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import type { Datos } from "@/lib/tipos";
import { pool, transaccion } from "./db";
import type { Coleccion } from "./validacion";

type Registro = Record<string, unknown>;
export const COLECCIONES: Coleccion[] = ["oportunidades", "viajes"];
const ZONA_HORARIA = "America/Mexico_City";
const nuevoId = () => randomBytes(6).toString("hex");

const lista = (t: Coleccion) => `(select coalesce(jsonb_agg(datos || jsonb_build_object('id', id) order by orden), '[]'::jsonb) from ${t})`;
const FOTO = `jsonb_build_object('rev', (select rev from estado where id = 1), 'oportunidades', ${lista("oportunidades")}, 'viajes', ${lista("viajes")})`;

export async function leerDatos(): Promise<Datos> {
  return (await pool().query<{ d: Datos }>(`select ${FOTO} as d`)).rows[0].d;
}

let ultima: { rev: number; json: string } | null = null;
/** Los datos en JSON. Si la versión no ha cambiado desde la última lectura, se reutiliza en vez de volver a traer todo de la base. */
export async function leerJSON(rev: number): Promise<string> {
  if (ultima?.rev === rev) return ultima.json;
  const d = await leerDatos(), json = JSON.stringify(d);
  ultima = { rev: d.rev, json };
  return json;
}

async function respaldar(c: PoolClient, motivo: "diario" | "antes de restaurar") {
  if (motivo === "diario") {
    const hay = await c.query(`select 1 from respaldos where motivo = 'diario' and fecha = (now() at time zone '${ZONA_HORARIA}')::date`);
    if (hay.rowCount) return;
  }
  await c.query(
    `insert into respaldos(fecha, motivo, rev, datos) select (now() at time zone '${ZONA_HORARIA}')::date, $1, (select rev from estado where id = 1), ${FOTO}`, [motivo]);
}

/** Todo cambio pasa por aquí: uno a la vez, con respaldo diario previo, número de versión y bitácora. fn devuelve null si no encontró el registro. */
async function cambiar<T>(usuarioId: string | null, accion: string, col: Coleccion | null, id: string | null, fn: (c: PoolClient) => Promise<T | null>, motivo: "diario" | "antes de restaurar" = "diario") {
  return transaccion(async c => {
    await c.query("select rev from estado where id = 1 for update");
    await respaldar(c, motivo);
    const r = await fn(c);
    if (r === null) return null;
    await c.query("update estado set rev = rev + 1 where id = 1");
    await c.query("insert into bitacora(usuario_id, accion, coleccion, registro_id) values ($1, $2, $3, $4)", [usuarioId, accion, col, id]);
    return r;
  });
}

async function insertar(c: PoolClient, col: Coleccion, regs: Registro[]) {
  await c.query(
    `insert into ${col}(id, datos) select x->>'id', x - 'id' from jsonb_array_elements($1::jsonb) with ordinality as t(x, n) order by n`,
    [JSON.stringify(regs)]);
}

export async function agregar(usuarioId: string, col: Coleccion, regs: Registro[]) {
  const nuevos = regs.map(r => ({ ...r, id: nuevoId() }));
  await cambiar(usuarioId, "agregar", col, nuevos.length === 1 ? nuevos[0].id : null, async c => { await insertar(c, col, nuevos); return true; });
  return nuevos.map(r => r.id);
}
export async function actualizar(usuarioId: string, col: Coleccion, id: string, cambio: Registro) {
  const datos: Registro = { ...cambio };
  delete datos.id;
  return cambiar(usuarioId, "actualizar", col, id, async c =>
    (await c.query(`update ${col} set datos = datos || $2::jsonb where id = $1`, [id, JSON.stringify(datos)])).rowCount || null);
}
export async function eliminar(usuarioId: string, col: Coleccion, id: string) {
  return cambiar(usuarioId, "eliminar", col, id, async c => (await c.query(`delete from ${col} where id = $1`, [id])).rowCount || null);
}
export async function restaurar(usuarioId: string | null, s: Record<Coleccion, Registro[]>) {
  return cambiar(usuarioId, "restaurar", null, null, async c => {
    for (const col of COLECCIONES) {
      const vistos = new Set<string>();
      const regs = s[col].map(r => {
        const id = typeof r.id === "string" && /^[\w-]{1,64}$/.test(r.id) && !vistos.has(r.id) ? r.id : nuevoId();
        vistos.add(id);
        return { ...r, id };
      });
      await c.query(`delete from ${col}`);
      await insertar(c, col, regs);
    }
    return true;
  }, "antes de restaurar");
}
