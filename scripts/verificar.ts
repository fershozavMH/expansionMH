// Compara la web contra la app original: base de datos, información de consulta e imágenes. No cambia nada.
//   npm run verificar                                   base de esta computadora
//   npx tsx --env-file=.env.nube scripts/verificar.ts   base de la nube, después de importar
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { runInNewContext } from "node:vm";
import { ASESORES } from "../src/datos/asesores";
import { DIAGNOSTICOS } from "../src/datos/diagnosticos";
import { FONDO } from "../src/datos/fondo";
import { PRECIERRE } from "../src/datos/precierre";
import type { Oportunidad } from "../src/lib/tipos";
import { COLECCIONES, leerDatos } from "../src/server/datos";
import { pool } from "../src/server/db";

const original = process.argv[2] || "../Pipeline MH App";
let fallas = 0;
function revisar(nombre: string, ok: boolean, detalle = "") {
  if (!ok) fallas++;
  console.log(`${ok ? "✓" : "✗"} ${nombre}${detalle ? " · " + detalle : ""}`);
}

// 1. cada registro y cada campo
const archivo = JSON.parse(readFileSync(join(original, "data/pipeline.json"), "utf8").replace(/^﻿/, ""));
const base = (await leerDatos()) as unknown as Record<string, { id: string }[]>;
for (const col of COLECCIONES) {
  const a = archivo[col] as { id: string }[], b = base[col];
  const distintos = a.filter((r, i) => !isDeepStrictEqual(r, b[i]));
  const campos = a.reduce((n, r) => n + Object.keys(r).length, 0);
  revisar(`${col}: ${b.length} de ${a.length} registros, ${campos.toLocaleString("es-MX")} campos`, a.length === b.length && !distintos.length, distintos.slice(0, 5).map(r => r.id).join(", "));
}
const suma = (l: Oportunidad[]) => l.reduce((s, r) => s + (Number(r.monto) || 0), 0);
const movimientos = (l: Oportunidad[]) => l.reduce((s, r) => s + (r.historial?.length || 0), 0);
const oa = archivo.oportunidades as Oportunidad[], ob = base.oportunidades as unknown as Oportunidad[];
revisar("suma de montos", suma(oa) === suma(ob), `$${suma(ob).toLocaleString("es-MX")}`);
revisar("movimientos del historial", movimientos(oa) === movimientos(ob), String(movimientos(ob)));

// 2. información de consulta
const ventana: Record<string, unknown> = {};
for (const f of ["asesores", "diagnosticos", "precierre", "fondo"]) runInNewContext(readFileSync(join(original, `public/datos/${f}.js`), "utf8"), { window: ventana });
const plano = (x: unknown) => JSON.parse(JSON.stringify(x ?? null));
const consulta: [string, string, unknown][] = [["asesores", "MH_ASESORES", ASESORES], ["diagnósticos de gira", "MH_DIAGNOSTICOS", DIAGNOSTICOS], ["metas y precierre", "MH_PRECIERRE", PRECIERRE], ["fondo animado", "MH_FONDO", FONDO]];
for (const [nombre, variable, web] of consulta) revisar(nombre, !!ventana[variable] && isDeepStrictEqual(plano(ventana[variable]), plano(web)), Array.isArray(web) ? String(web.length) : "");

// 3. imágenes y video
const huella = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");
const archivos = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? archivos(p) : [p]; });
const dir = join(original, "public/img"), imgs = archivos(dir);
const malas = imgs.filter(f => { try { return huella(f) !== huella(join("public/img", relative(dir, f))); } catch { return true; } });
revisar(`imágenes y video: ${imgs.length - malas.length} de ${imgs.length}`, !malas.length, malas.join(", "));

// 4. la base acepta altas y cambios (la transacción se cancela: no queda nada)
const c = await pool().connect();
try {
  await c.query("begin");
  for (const t of COLECCIONES) {
    await c.query(`insert into ${t}(id, datos) values ('prueba-verificar', '{"a":"á ñ €"}')`);
    await c.query(`update ${t} set datos = datos || '{"b":[1,2.5]}' where id = 'prueba-verificar'`);
    const r = await c.query(`select datos from ${t} where id = 'prueba-verificar'`);
    revisar(`la base guarda y cambia registros en ${t}`, isDeepStrictEqual(r.rows[0]?.datos, { a: "á ñ €", b: [1, 2.5] }));
  }
} finally {
  await c.query("rollback");
  c.release();
}
const v = (await pool().query("select version() v, current_setting('server_encoding') e")).rows[0];
revisar("codificación UTF-8 (acentos y ñ)", v.e === "UTF8", v.v.split(" ").slice(0, 2).join(" "));

await pool().end();
console.log(fallas ? `\n${fallas} diferencias.` : "\nTodo completo.");
process.exit(fallas ? 1 : 0);
