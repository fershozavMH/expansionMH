import { Pool, type PoolClient } from "pg";
import { CA_SUPABASE } from "./certificado";

const global_ = globalThis as unknown as { mhPool?: Pool };

/** Fuera de esta computadora la conexión siempre va cifrada y se verifica el servidor, diga lo que diga la cadena. */
function conexion(cadena: string) {
  let u: URL;
  try { u = new URL(cadena); } catch { throw new Error("DATABASE_URL no es una cadena de conexión válida."); }
  if (["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) return { connectionString: cadena };
  for (const k of [...u.searchParams.keys()]) if (/^ssl|^uselibpqcompat$/.test(k)) u.searchParams.delete(k);
  return { connectionString: u.href, ssl: { rejectUnauthorized: true, ...(/\.supabase\.(com|co)$/.test(u.hostname) ? { ca: CA_SUPABASE } : {}) } };
}

export function pool(): Pool {
  if (global_.mhPool) return global_.mhPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Falta la variable DATABASE_URL.");
  const p = new Pool({ ...conexion(connectionString), max: Number(process.env.DB_MAX) || 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  p.on("error", e => console.error("Conexión de base de datos:", e.message));
  return (global_.mhPool = p);
}

export async function transaccion<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
