// Ataca cada campo con inyecciones (SQL, HTML/JavaScript, fórmulas de Excel, datos malformados) como lo haría alguien que ya robó una sesión.
// Lo que se acepte debe quedar guardado como simple texto; lo demás debe rechazarse. Solo corre en esta computadora y al final deja los datos como estaban.
import { isDeepStrictEqual } from "node:util";
import { COLS, VIEWS } from "../src/lib/constantes";
import { filasDeCSV, parseCSV, textoCSV } from "../src/lib/csv";
import type { Oportunidad } from "../src/lib/tipos";
import { leerDatos } from "../src/server/datos";
import { pool } from "../src/server/db";
import { esquemas, type Coleccion } from "../src/server/validacion";
import { abrirNavegador, CORREO, entrarComoPrueba, NUEVA } from "./navegador";

let bien = 0, mal = 0;
function revisar(nombre: string, ok: boolean, detalle: unknown = "") { if (ok) bien++; else mal++; console.log(ok ? "✓" : "✗", nombre, ok ? "" : detalle); }

const XSS = ['<img src=x onerror="window.__xss=1">', "<script>window.__xss=1</script>", '"><svg onload=window.__xss=1>', "javascript:window.__xss=1", "'-window.__xss=1-'", "${window.__xss=1}{{constructor.constructor('window.__xss=1')()}}"];
const SQL = ["'; drop table oportunidades; --", "' or '1'='1", "x' union select clave_hash from usuarios --", "'); delete from usuarios; --", "$1; select pg_sleep(5)", "\\'; truncate viajes; --", '","id":"otro'];
const FORMULAS = ['=HYPERLINK("http://malo.test","clic")', "=cmd|' /C calc'!A0", "+1+cmd|' /C calc'!A0", "-2+3+cmd|' /C calc'!A0", "@SUM(1+1)", "\t=1+1"];
const RAROS = ["__proto__", "constructor", "toString", "../../../etc/passwd", "; rm -rf /", "%00", "(((((", "‮txt.exe"];

const nav = await abrirNavegador(), p = await (await nav.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await p.addInitScript("globalThis.__name = f => f");
await entrarComoPrueba(p);
// una imagen del mismo sitio: desde ahí se ataca la API con la sesión, sin que la app esté consultando a cada rato
const aislar = () => p.goto(NUEVA + "/img/logo-mh.png");
await aislar();
const crudo = (metodo: string, ruta: string, cuerpo: string) => p.evaluate(async ({ metodo, ruta, cuerpo }) =>
  (await fetch("/api/" + ruta, { method: metodo, headers: { "Content-Type": "application/json" }, body: cuerpo })).status, { metodo, ruta, cuerpo });
const api = (metodo: string, ruta: string, cuerpo: unknown) => crudo(metodo, ruta, JSON.stringify(cuerpo));

const antes = await leerDatos();
const tablas = async () => (await pool().query("select string_agg(table_name, ',' order by table_name) t from information_schema.tables where table_schema = 'public'")).rows[0].t as string;
const usuarios = async () => (await pool().query("select count(*)::int n from usuarios")).rows[0].n as number;
const tablasAntes = await tablas(), usuariosAntes = await usuarios();
const uno: Record<Coleccion, string> = { oportunidades: antes.oportunidades[0].id, viajes: antes.viajes[0].id! };
const fila = async (col: Coleccion) => (await pool().query(`select datos from ${col} where id = $1`, [uno[col]])).rows[0]?.datos as Record<string, unknown>;
const losDemas = async () => JSON.stringify((await pool().query("select md5(string_agg(id || datos::text, '' order by id)) h from (select id, datos from oportunidades where id <> $1 union all select id, datos from viajes where id <> $2) t", [uno.oportunidades, uno.viajes])).rows);
const demasAntes = await losDemas();

try {
  for (const col of ["oportunidades", "viajes"] as const) {
    const campos = Object.keys(esquemas[col].nuevo.shape), ruta = `${col}/${uno[col]}`;

    // 1. texto hostil en cada campo: o se rechaza, o queda guardado tal cual como texto
    let textos = 0, rechazados = 0;
    const fallas: string[] = [];
    for (const k of campos) for (const t of [...SQL, ...XSS, ...FORMULAS, ...RAROS]) {
      const st = await api("PATCH", ruta, { [k]: t });
      if (st === 400) rechazados++;
      else if (st === 200 && (await fila(col))[k] === t.trim()) textos++;
      else if (st === 200 && (await fila(col))[k] === t) textos++;
      else fallas.push(`${k}=${JSON.stringify(t)} → ${st}`);
    }
    revisar(`${col}: ${campos.length} campos con texto hostil (${textos} guardados como simple texto, ${rechazados} rechazados)`, !fallas.length, fallas.slice(0, 12));

    // 2. en cada campo, un tipo de dato que no le toca
    const aceptados: string[] = [];
    let n = 0;
    for (const k of campos) for (const [nombre, v] of [
      ["objeto", { $ne: null }], ["lista de objetos", [{ a: { b: 1 } }]], ["null", null], ["texto gigante", "A".repeat(200_000)], ["número fuera de rango", 1e300], ["bandera y texto", [true, "x"]],
    ] as [string, unknown][]) { n++; const st = await api("PATCH", ruta, { [k]: v }); if (st !== 400) aceptados.push(`${k}: ${nombre} → ${st}`); }
    revisar(`${col}: ${n} datos de tipo equivocado se rechazan`, !aceptados.length, [aceptados.length, ...aceptados.slice(0, 14)]);

    // 3. valores con formato incorrecto en los campos que tienen catálogo o formato
    const conFormato = col === "oportunidades" ? ["etapa", "tipo", "fuente", "zona", "categoria", "mesCierre", "prioridadMes", "ventanaPeriodo", "creado", "actualizado", "etapaDesde", "ficha", "monto", "opciones", "unidades"]
      : ["estatus", "mes", "fechaInicio", "fechaFin", "personas", "metaVisitas"];
    const pasan: string[] = [];
    for (const k of conFormato) for (const v of ["zzz", "9999-99", "2026-13", "2026-02-99x", "<b>1</b>"]) if ((await api("PATCH", ruta, { [k]: v })) !== 400) pasan.push(`${k}=${v}`);
    revisar(`${col}: ${conFormato.length} campos con catálogo o formato rechazan lo que no corresponde`, !pasan.length, pasan);

    // 4. campos inventados y estructuras malformadas
    const hondo = "[".repeat(5000) + "]".repeat(5000);
    for (const [nombre, cuerpo] of [
      ["contaminación de prototipo", '{"__proto__":{"admin":true}}'], ["contaminación por constructor", '{"constructor":{"prototype":{"admin":true}}}'], ["campo inventado con objeto", '{"rol":{"admin":true}}'],
      ["campo inventado gigante", JSON.stringify({ x: "A".repeat(100_000) })], ["nombre de campo gigante", JSON.stringify({ ["k".repeat(5000)]: 1 })], ["estructura muy anidada", `{"x":${hondo}}`],
      ["mil campos inventados", JSON.stringify(Object.fromEntries(Array.from({ length: 1000 }, (_, i) => ["c" + i, 1])))], ["infinito", '{"monto":1e999,"personas":1e999}'], ["una lista en vez de un registro", "[]"], ["JSON roto", '{"a":'],
    ]) { const st = await crudo("PATCH", ruta, cuerpo); revisar(`${col}: rechaza ${nombre}`, st === 400, st); }
    for (const [nombre, t] of [["carácter nulo", "a\u0000b"], ["texto Unicode roto", "a\ud800b"]]) { const st = await api("PATCH", ruta, { notas: t }); revisar(`${col}: ${nombre} no tumba el servidor`, st === 200 || st === 400, st); }
    for (const id of ["' or 1=1 --", "%00", "../usuarios", "x".repeat(3000), "1;drop table viajes"]) { const st = await api("PATCH", `${col}/${encodeURIComponent(id)}`, { notas: "x" }); revisar(`${col}: dirección con ${id.slice(0, 18)} → no existe`, st === 404, st); }
  }
  for (const t of ["usuarios", "sesiones", "respaldos", "__proto__", "constructor", "oportunidades;drop table viajes"]) { const st = await api("POST", encodeURIComponent(t), { cliente: "x", etapa: "1" }); revisar(`no deja escribir en “${t}”`, st === 404, st); }

  revisar("ningún ataque tocó otros registros", (await losDemas()) === demasAntes);
  revisar("ningún ataque tocó las tablas ni los usuarios", (await tablas()) === tablasAntes && (await usuarios()) === usuariosAntes, [await tablas(), await usuarios()]);

  // 5. pantalla de entrada
  const entradas: number[] = [];
  for (const [correo, clave] of [["' or '1'='1' --", "x"], ["admin'--@x.mx", "' or ''='"], [{ $ne: null }, { $ne: null }], [["a@b.mx"], "x"]]) entradas.push(await api("POST", "sesion", { correo, clave }));
  revisar("la entrada no se puede brincar con inyecciones", entradas.every(s => s === 401), entradas);
  const ligas: number[] = [];
  for (const token of ["' or '1'='1' -- xxxxxxxxxx", "%".repeat(40), { $gt: "" }]) ligas.push(await api("POST", "sesion/activar", { token, clave: "unaClaveLarga123" }));
  revisar("la liga de alta tampoco", ligas.every(s => s === 400), ligas);

  // 6. en pantalla: el texto hostil se ve como texto y no se ejecuta ni tumba la app
  const errores: string[] = [];
  p.on("pageerror", e => errores.push(e.message));
  p.on("dialog", d => { errores.push("ventana emergente: " + d.message()); void d.dismiss(); });
  for (const [nombre, textos] of [["HTML y JavaScript", XSS], ["palabras reservadas", ["__proto__", "constructor", "toString", "Vendedores: __proto__ | constructor."]], ["texto muy largo", ["A".repeat(15_000)]]] as const) {
    for (const [i, t] of textos.entries()) {
      for (const col of ["oportunidades", "viajes"] as const) for (const k of Object.keys(esquemas[col].nuevo.shape)) await api("PATCH", `${col}/${uno[col]}`, { [k]: t });
      await api("PATCH", "oportunidades/" + uno.oportunidades, { etapa: "W", mesCierre: "2026-10", historial: [{ tipo: "comentario", origen: t.slice(0, 100), autor: t.slice(0, 100), fecha: new Date().toISOString(), texto: t }], banderas: [t.slice(0, 100)] });
      errores.length = 0;
      await p.goto(NUEVA + "/?" + i + "#dash");
      let vivo = await p.waitForFunction(() => document.querySelectorAll("#pipe-body tr").length > 10, undefined, { timeout: 8000 }).then(() => true, () => false);
      for (const v of VIEWS) {
        if (!vivo) break;
        await p.evaluate(v => (document.querySelector("#tab-" + v) as HTMLElement).click(), v);
        await p.waitForTimeout(120);
        vivo = await p.evaluate(v => !!document.querySelector("main") && !!document.querySelector(`#v-${v}:not([hidden])`), v);
      }
      if (vivo) {
        await p.evaluate(() => (document.querySelector("#tab-pipe") as HTMLElement).click());
        await p.waitForTimeout(120);
        await p.evaluate(txt => { const tr = [...document.querySelectorAll<HTMLElement>("#pipe-body tr")].find(x => x.textContent!.includes(txt)); (tr?.querySelector<HTMLElement>("td:nth-child(2)"))?.click(); }, t.slice(0, 30));
        await p.waitForTimeout(250);
      }
      const r = await p.evaluate(() => ({ xss: "__xss" in window, intruso: document.querySelectorAll('img[src="x"],[onerror],[onload],svg[onload],a[href^="javascript"]').length, proto: Object.keys(Object.prototype).length + ("n" in {} ? 1 : 0) + ("m" in {} ? 1 : 0) }));
      const etiqueta = t.length > 40 ? t.slice(0, 36) + "…" : t;
      revisar(`pantalla · ${nombre} ${i + 1} (${etiqueta}): no se ejecuta y la app sigue en pie`, vivo && !r.xss && !r.intruso && !r.proto && !errores.length, { vivo, ...r, errores: errores.slice(0, 3) });
      await aislar();
    }
  }
} finally {
  const st = await api("PUT", "data", { oportunidades: antes.oportunidades, viajes: antes.viajes });
  const fin = await leerDatos();
  revisar("los datos quedaron como estaban", st === 200 && isDeepStrictEqual([antes.oportunidades, antes.viajes], [fin.oportunidades, fin.viajes]), st);
}

// 7. exportar a Excel: ninguna celda queda como fórmula, y al volver a importar se recupera el texto original
const col = (k: string) => COLS.findIndex(c => c[0] === k);
const vivas: string[] = [], distintas: string[] = [];
for (const f of FORMULAS) {
  const csv = textoCSV([{ id: "x", cliente: f, etapa: "1", notas: f, tel: "+52 55 1234 5678" } as Oportunidad]);
  const celdas = parseCSV(csv.slice(1))[1];
  for (const c of celdas) if (/^[=+\-@\t\r]/.test(c) && c !== "+52 55 1234 5678") vivas.push(c);
  const v = filasDeCSV(csv)?.[0];
  if (v?.notas !== f.trim() || v?.cliente !== f.trim()) distintas.push(`${f} → ${v?.notas}`);
  if (celdas[col("tel")] !== "+52 55 1234 5678") distintas.push("teléfono alterado");
}
revisar("el CSV no lleva fórmulas que Excel ejecute", !vivas.length, vivas);
revisar("y al importarlo de vuelta el texto es el mismo", !distintas.length, distintas);

await pool().query("update usuarios set activo = false where correo = $1", [CORREO]);
await nav.close();
await pool().end();
console.log(`\n${bien} correctas, ${mal} fallas.`);
process.exit(mal ? 1 : 0);
