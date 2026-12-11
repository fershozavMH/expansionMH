import { Pool, type PoolClient } from "pg";

const global_ = globalThis as unknown as { mhPool?: Pool };

export function pool(): Pool {
  if (global_.mhPool) return global_.mhPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Falta la variable DATABASE_URL.");
  const p = new Pool({ connectionString, max: Number(process.env.DB_MAX) || 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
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
