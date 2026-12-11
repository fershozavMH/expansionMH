import { hashClave, huella, nuevoToken } from "./cifrado";
import { pool, transaccion } from "./db";

export const CLAVE_MIN = 10;
const HORAS = 72;

/** Crea la liga de un solo uso con la que la persona elige (o cambia) su contraseña. */
export async function crearInvitacion(usuarioId: string) {
  const token = nuevoToken();
  await pool().query("delete from invitaciones where usuario_id = $1", [usuarioId]);
  await pool().query(`insert into invitaciones(token_hash, usuario_id, expira) values ($1, $2, now() + interval '${HORAS} hours')`, [huella(token), usuarioId]);
  return token;
}

export async function activar(token: string, clave: string): Promise<boolean> {
  const hash = await hashClave(clave);
  return transaccion(async c => {
    const r = await c.query<{ usuario_id: string }>(
      `update invitaciones i set usada = now() from usuarios u
       where i.token_hash = $1 and i.usada is null and i.expira > now() and u.id = i.usuario_id and u.activo
       returning i.usuario_id`, [huella(token)]);
    if (!r.rowCount) return false;
    const id = r.rows[0].usuario_id;
    await c.query("update usuarios set clave_hash = $2 where id = $1", [id, hash]);
    await c.query("delete from sesiones where usuario_id = $1", [id]);
    return true;
  });
}
