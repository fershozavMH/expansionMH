import { conSesion, cuerpo, error, json } from "@/server/api";
import { leerDatos, restaurar } from "@/server/datos";
import { respaldo } from "@/server/validacion";

export const GET = conSesion(async () => json(await leerDatos()));

export const PUT = conSesion(async (req, u) => {
  const s = respaldo.safeParse(await cuerpo(req));
  if (!s.success) return error(400, "cuerpo inválido");
  await restaurar(u.id, s.data);
  return json({ ok: true });
});
