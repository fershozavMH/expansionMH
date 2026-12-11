import { cookies, headers } from "next/headers";
import { COOKIE, claveCorrecta, firmarCookie, huella, nuevoToken, PRODUCCION, tokenDeCookie } from "./cifrado";
import { pool } from "./db";

const DIAS = 7, VENTANA_MIN = 15, MAX_POR_CUENTA_E_IP = 5, MAX_POR_IP = 20, MAX_POR_CUENTA = 30;

/** rev: versión actual de los datos. Viene en la misma consulta porque es lo que cada pantalla pregunta a cada rato. */
export interface Usuario { id: string; correo: string; nombre: string; rev: number }

export async function usuarioActual(): Promise<Usuario | null> {
  const token = tokenDeCookie((await cookies()).get(COOKIE)?.value);
  if (!token) return null;
  const r = await pool().query<Usuario>(
    `select u.id, u.correo, u.nombre, (select rev from estado where id = 1) as rev from sesiones s join usuarios u on u.id = s.usuario_id
     where s.token_hash = $1 and s.expira > now() and u.activo`, [huella(token)]);
  return r.rows[0] || null;
}

async function abrirSesion(usuarioId: string) {
  const token = nuevoToken(), expira = new Date(Date.now() + DIAS * 864e5);
  await pool().query("delete from sesiones where expira < now()");
  await pool().query("insert into sesiones(token_hash, usuario_id, expira) values ($1, $2, $3)", [huella(token), usuarioId, expira]);
  (await cookies()).set(COOKIE, firmarCookie(token, expira), { httpOnly: true, secure: PRODUCCION, sameSite: "lax", path: "/", expires: expira });
}

export async function cerrarSesion() {
  const c = await cookies(), token = tokenDeCookie(c.get(COOKIE)?.value);
  if (token) await pool().query("delete from sesiones where token_hash = $1", [huella(token)]);
  c.set(COOKIE, "", { httpOnly: true, secure: PRODUCCION, sameSite: "lax", path: "/", maxAge: 0 });
}

async function ip() {
  const h = await headers();
  return h.get("x-real-ip") || (h.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}

export type ResultadoEntrada = "ok" | "incorrecto" | "bloqueado";

export async function entrar(correo: string, clave: string): Promise<ResultadoEntrada> {
  const dir = await ip(), claves = [`${correo}|${dir}`, `ip:${dir}`, `cta:${correo}`];
  await pool().query(`delete from intentos where momento < now() - interval '${VENTANA_MIN} minutes'`);
  // el intento se anota antes de revisar la contraseña: así no se puede rebasar el límite con peticiones simultáneas
  await pool().query("insert into intentos(clave) select unnest($1::text[])", [claves]);
  const { rows } = await pool().query<{ clave: string; n: number }>(
    "select clave, count(*)::int as n from intentos where clave = any($1) group by clave", [claves]);
  const n = (k: string) => rows.find(x => x.clave === k)?.n || 0;
  if (n(claves[0]) > MAX_POR_CUENTA_E_IP || n(claves[1]) > MAX_POR_IP || n(claves[2]) > MAX_POR_CUENTA) return "bloqueado";

  const u = (await pool().query<{ id: string; clave_hash: string | null; activo: boolean }>(
    "select id, clave_hash, activo from usuarios where correo = $1", [correo])).rows[0];
  const ok = await claveCorrecta(clave, u?.clave_hash ?? null);
  if (!ok || !u.activo) return "incorrecto";
  await pool().query("delete from intentos where clave = $1 or clave = $2", [claves[0], claves[2]]);
  await abrirSesion(u.id);
  return "ok";
}
