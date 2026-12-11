// Pide cada ruta y cada archivo público sin una sesión válida y confirma que no se entrega nada. No cambia datos: los cuerpos que manda son inválidos a propósito.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { COOKIE, firmarCookie, nuevoToken } from "../src/server/cifrado";
import { leerDatos } from "../src/server/datos";
import { pool } from "../src/server/db";

const WEB = "http://localhost:3100";
let bien = 0, mal = 0;
function revisar(nombre: string, ok: boolean, detalle: unknown = "") { if (ok) bien++; else mal++; console.log(ok ? "✓" : "✗", nombre, ok ? "" : detalle); }
const pide = (ruta: string, method = "GET", extra: Record<string, string> = {}) =>
  fetch(WEB + ruta, { method, redirect: "manual", headers: { Origin: WEB, "Content-Type": "application/json", ...extra }, body: method === "GET" ? undefined : "{}" });

const antes = await leerDatos();
const archivos = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? archivos(p) : [p]; });
const publicos = archivos("public").map(f => f.replace(/\\/g, "/").replace(/^public/, ""));
const rutas = (Object.values(JSON.parse(readFileSync(".next/app-path-routes-manifest.json", "utf8"))) as string[]).filter(r => !r.startsWith("/_"));
console.log("rutas publicadas:", rutas.join("  "));

const abiertas = ["/entrar", "/activar", "/api/sesion", "/api/sesion/activar"];
const protegidas = rutas.filter(r => !abiertas.includes(r)).map(r => r.replace("[col]", "oportunidades").replace("[id]", "x"));
const en7dias = new Date(Date.now() + 7 * 864e5), token = nuevoToken();
const firmada = firmarCookie(token, en7dias);
const casos: [string, Record<string, string>][] = [
  ["sin cookie", {}],
  ["cookie inventada", { Cookie: `${COOKIE}=hola` }],
  ["cookie con firma falsa", { Cookie: `${COOKIE}=${firmada.slice(0, -3)}AAA` }],
  ["cookie firmada pero vencida", { Cookie: `${COOKIE}=${firmarCookie(token, new Date(Date.now() - 1000))}` }],
  ["cookie con firma auténtica pero sin sesión en la base", { Cookie: `${COOKIE}=${firmada}` }],
  ["encabezado para brincarse el proxy", { "x-middleware-subrequest": "src/proxy:src/proxy:src/proxy:src/proxy:src/proxy" }],
];
for (const [caso, h] of casos) {
  const fuga: string[] = [];
  let n = 0;
  for (const r of protegidas) for (const m of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    const x = await pide(r, m, h); n++;
    const aEntrar = r === "/" && x.status === 307 && /\/entrar$/.test(x.headers.get("location") || "");
    // 405: esa ruta no tiene ese método
    if (x.status !== 401 && x.status !== 405 && !aEntrar) fuga.push(`${m} ${r} ${x.status}`);
  }
  revisar(`${caso}: ${n} peticiones rechazadas`, !fuga.length, fuga);
}

const logos = publicos.filter(f => /^\/img\/(logo-mh|xpansion-logo)/.test(f)), privados = publicos.filter(f => !logos.includes(f));
const pasan: string[] = [];
for (const f of privados) for (const [caso, h] of casos.filter(c => !c[0].includes("auténtica"))) if ((await pide(f, "GET", h)).status !== 401) pasan.push(`${f} (${caso})`);
revisar(`${privados.length} fotos y videos no se entregan sin cookie válida (${logos.length} logos sí, para la pantalla de entrada)`, !pasan.length, pasan);
// control: confirma que el 401 de la API viene de revisar la base y no de un nombre de cookie equivocado
revisar("control: la cookie con firma auténtica sí pasa el primer filtro", (await pide(privados[0], "GET", { Cookie: `${COOKIE}=${firmada}` })).status === 200);

const raros = ["/api/data/", "/API/data", "/api//data", "/api/%64ata", "/api/data?x=1", "/entrar/../api/data", "/entrar/%2e%2e/api/data", "/_next/static/../../api/data", "/_next/static/%2e%2e/%2e%2e/api/data", "/img/logo-mh/../asesores/david-olivas.jpg", "/api/data;.png", "/?_rsc=1", "/api/oportunidades", "/.env.local", "/package.json", "/pipeline.json"];
const malos: string[] = [];
for (const r of raros) { const x = await pide(r), t = await x.text(); if (x.status === 200 || t.includes('"cliente"')) malos.push(`${r} ${x.status}`); }
revisar(`${raros.length} direcciones disfrazadas no entregan nada`, !malos.length, malos);

const nombres = antes.oportunidades.map(o => o.cliente).filter(c => c.length > 8);
for (const r of ["/entrar", "/activar"]) { const t = await (await pide(r)).text(); revisar(`${r} no contiene datos de clientes`, !nombres.some(c => t.includes(c))); }
const estaticos = archivos(".next/static").filter(f => /\.(js|css|html|json)$/.test(f)).map(f => readFileSync(f, "utf8"));
revisar(`${estaticos.length} archivos de código públicos no contienen clientes`, !nombres.some(c => estaticos.some(t => t.includes(c))), nombres.filter(c => estaticos.some(t => t.includes(c))));

revisar("ningún intento cambió los datos", JSON.stringify(antes) === JSON.stringify(await leerDatos()));
await pool().end();
console.log(`\n${bien} correctas, ${mal} fallas.`);
process.exit(mal ? 1 : 0);
