// Prueba de guardado: entra como una persona y, por la web, vuelve a guardar TODA la información real y confirma que queda igual en la base.
// Al terminar deja los datos como estaban. Solo corre contra esta computadora.
import { isDeepStrictEqual } from "node:util";
import { COLECCIONES, leerDatos } from "../src/server/datos";
import { pool } from "../src/server/db";
import { abrirNavegador, CORREO, entrarComoPrueba } from "./navegador";

type Reg = Record<string, unknown> & { id: string };
type Todo = { rev: number } & Record<(typeof COLECCIONES)[number], Reg[]>;
const base = async () => (await leerDatos()) as unknown as Todo;
let bien = 0, mal = 0;
function revisar(nombre: string, ok: boolean, detalle: unknown = "") { if (ok) bien++; else mal++; console.log(ok ? "✓" : "✗", nombre, ok ? "" : detalle); }

const nav = await abrirNavegador(), p = await (await nav.newContext()).newPage();
await entrarComoPrueba(p);
const api = (metodo: string, ruta: string, cuerpo?: unknown) => p.evaluate(async ({ metodo, ruta, cuerpo }) => {
  const r = await fetch("/api/" + ruta, { method: metodo, headers: { "Content-Type": "application/json" }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  return { estado: r.status, datos: await r.json().catch(() => null) };
}, { metodo, ruta, cuerpo });

const antes = await base();
const sinId = (r: Reg) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "id"));

// 1. volver a guardar cada registro real, completo, como lo hace la ficha
let guardados = 0;
for (const col of COLECCIONES) for (const r of antes[col]) if ((await api("PATCH", `${col}/${encodeURIComponent(r.id)}`, sinId(r))).estado === 200) guardados++;
const tras = await base(), total = antes.oportunidades.length + antes.viajes.length;
revisar(`${guardados} de ${total} registros se guardan por la web`, guardados === total);
revisar("y quedan idénticos en la base", COLECCIONES.every(c => isDeepStrictEqual(antes[c], tras[c])));
revisar("cada guardado sube la versión (así se enteran las demás pantallas)", tras.rev === antes.rev + total, [antes.rev, tras.rev]);

// 2. dar de alta una copia de cada registro: prueba que la base acepta todos los campos en registros nuevos
for (const col of COLECCIONES) {
  const alta = await api("POST", col, antes[col].map(sinId));
  const ids: string[] = alta.datos?.ids || [], nuevos = (await base())[col].filter(r => ids.includes(r.id));
  revisar(`${ids.length} altas nuevas en ${col}, con todos sus campos`, ids.length === antes[col].length && isDeepStrictEqual(nuevos.map(sinId), antes[col].map(sinId)), alta.estado);
}

// 3. cambiar cada campo que existe hoy, uno por uno, en un registro
const campos = [...new Set(antes.oportunidades.flatMap(r => Object.keys(r)))].filter(k => k !== "id" && k !== "cliente"), uno = antes.oportunidades[0].id;
const valor = (k: string): unknown => { const v = antes.oportunidades.find(r => r[k] !== undefined && r[k] !== null)![k]; return typeof v === "number" ? 98765.43 : typeof v === "boolean" ? !v : Array.isArray(v) ? (k === "historial" ? [{ tipo: "comentario", texto: "áéí ñ “prueba” 👷" }] : ["Subasta"]) : k === "etapa" ? "3" : "Prueba áéñ €"; };
// estos solo aceptan su catálogo o formato: se prueba con otro valor real
const CATALOGO = new Set(["tipo", "zona", "ficha", "creado", "fuente", "categoria", "mesCierre", "actualizado", "prioridadMes", "ventanaPeriodo", "etapaDesde"]);
const malos: string[] = [];
for (const k of campos) {
  const v = CATALOGO.has(k) ? antes.oportunidades.map(r => r[k]).find(x => x && x !== antes.oportunidades[0][k]) : valor(k);
  await api("PATCH", "oportunidades/" + uno, { [k]: v });
  if (!isDeepStrictEqual((await base()).oportunidades[0][k], v)) malos.push(k);
}
revisar(`${campos.length} campos del cliente se pueden cambiar y quedan guardados`, !malos.length, malos);

// 4. una edición equivocada se puede recuperar: restaurar lo de antes por la web
const resta = await api("PUT", "data", { oportunidades: antes.oportunidades, viajes: antes.viajes }), fin = await base();
revisar("restaurar deja todo exactamente como estaba", resta.estado === 200 && COLECCIONES.every(c => isDeepStrictEqual(antes[c], fin[c])));
const copia = (await pool().query("select datos from respaldos where motivo = 'antes de restaurar' order by id desc limit 1")).rows[0]?.datos as Todo | undefined;
revisar("y antes de restaurar se guardó copia de lo que había", copia?.oportunidades.length === antes.oportunidades.length * 2, copia?.oportunidades.length);
revisar("existe el respaldo automático de hoy", (await pool().query("select 1 from respaldos where motivo = 'diario' and fecha = (now() at time zone 'America/Mexico_City')::date")).rowCount === 1);
const bit = (await pool().query("select count(*)::int n from bitacora b join usuarios u on u.id = b.usuario_id where u.correo = $1", [CORREO])).rows[0].n;
revisar("la bitácora registró quién hizo cada cambio", bit === total + 2 + campos.length + 1, bit);

await pool().query("update usuarios set activo = false where correo = $1", [CORREO]);
await nav.close();
await pool().end();
console.log(`\n${bien} correctas, ${mal} fallas.`);
process.exit(mal ? 1 : 0);
