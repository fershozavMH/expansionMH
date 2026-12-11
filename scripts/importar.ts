// Carga un pipeline.json (o un respaldo) y reemplaza lo que haya en la base. Antes guarda una copia en "respaldos".
//   npm run db:importar -- "../Pipeline MH App/data/pipeline.json"
// Al terminar compara la base contra el archivo, registro por registro y campo por campo.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { COLECCIONES, leerDatos, restaurar } from "../src/server/datos";
import { pool } from "../src/server/db";
import { respaldo } from "../src/server/validacion";

const archivo = process.argv[2];
if (!archivo) throw new Error("Indica el archivo: npm run db:importar -- ruta/pipeline.json");
const texto = readFileSync(archivo, "utf8").replace(/^\ufeff/, "");
const original = JSON.parse(texto);

const actual = await leerDatos();
const hay = actual.oportunidades.length + actual.viajes.length;
if (hay && !process.argv.includes("--reemplazar"))
  throw new Error(`La base ya tiene ${hay} registros. Para reemplazarlos agrega --reemplazar (se guarda copia antes).`);

const revisado = respaldo.safeParse(JSON.parse(texto));
if (!revisado.success) throw new Error("El archivo no es válido:\n" + revisado.error.issues.slice(0, 10).map(i => `${i.path.join(".")}: ${i.message}`).join("\n"));
await restaurar(null, original);

const base = await leerDatos() as unknown as Record<string, { id: string }[]>;
let fallas = 0;
for (const col of COLECCIONES) {
  const a = original[col] as { id: string }[], b = base[col];
  if (a.length !== b.length) fallas++;
  a.forEach((r, i) => { if (!isDeepStrictEqual(r, b[i])) { fallas++; console.error(`Diferente: ${col} ${r.id}`); } });
  console.log(`${col}: ${a.length} en el archivo, ${b.length} en la base`);
}
await pool().end();
if (fallas) { console.error(`${fallas} diferencias.`); process.exit(1); }
console.log("Verificado: todos los registros y campos son idénticos.");
