// Altas y bajas de usuarios. La contraseña la elige cada persona con su liga.
//   npm run usuario -- alta correo@empresa.com "Nombre Apellido"
//   npm run usuario -- liga correo@empresa.com        (nueva liga: olvidó su contraseña)
//   npm run usuario -- baja correo@empresa.com        (cierra sus sesiones y ya no entra)
//   npm run usuario -- lista
import { crearInvitacion } from "../src/server/activacion";
import { pool } from "../src/server/db";

const [accion, correoArg, nombre] = process.argv.slice(2);
const correo = (correoArg || "").trim().toLowerCase();
const sitio = (process.env.SITIO || "http://localhost:3000").replace(/\/$/, "");

async function liga(id: string) {
  console.log(`Liga para elegir contraseña (un solo uso, vence en 72 horas):\n${sitio}/activar#${await crearInvitacion(id)}`);
}
async function buscar() {
  const r = await pool().query<{ id: string }>("select id from usuarios where correo = $1", [correo]);
  if (!r.rows[0]) throw new Error("No existe ese correo.");
  return r.rows[0].id;
}

if (accion === "alta" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo) && nombre) {
  const r = await pool().query<{ id: string }>(
    "insert into usuarios(correo, nombre) values ($1, $2) on conflict (correo) do update set nombre = excluded.nombre, activo = true returning id", [correo, nombre]);
  await liga(r.rows[0].id);
} else if (accion === "liga") {
  await liga(await buscar());
} else if (accion === "baja") {
  const id = await buscar();
  await pool().query("update usuarios set activo = false where id = $1", [id]);
  await pool().query("delete from sesiones where usuario_id = $1", [id]);
  console.log("Usuario dado de baja y sesiones cerradas.");
} else if (accion === "lista") {
  console.table((await pool().query("select correo, nombre, activo, clave_hash is not null as con_contraseña from usuarios order by nombre")).rows);
} else {
  console.error('Uso: alta correo "Nombre" | liga correo | baja correo | lista');
  process.exitCode = 1;
}
await pool().end();
