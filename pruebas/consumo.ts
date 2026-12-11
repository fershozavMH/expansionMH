// Mide lo que consume la app: peticiones y peso al abrir, al volver a abrir y por cada minuto que se queda abierta. No cambia datos.
import { gzipSync } from "node:zlib";
import { leerDatos } from "../src/server/datos";
import { pool } from "../src/server/db";
import { abrirNavegador, CORREO, entrarComoPrueba, NUEVA } from "./navegador";

const nav = await abrirNavegador(), ctx = await nav.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
await entrarComoPrueba(p);
const cdp = await ctx.newCDPSession(p);
await cdp.send("Network.enable");
type Pet = { url: string; tipo: string; estado: number; bytes: number; cache: boolean };
const vivas = new Map<string, Pet>();
let hechas: Pet[] = [];
cdp.on("Network.responseReceived", e => { vivas.set(e.requestId, { url: new URL(e.response.url).pathname, tipo: e.type, estado: e.response.status, bytes: 0, cache: !!e.response.fromDiskCache }); });
cdp.on("Network.requestServedFromCache", e => { const x = vivas.get(e.requestId); if (x) x.cache = true; });
cdp.on("Network.loadingFinished", e => { const x = vivas.get(e.requestId); if (x) hechas.push({ ...x, bytes: e.encodedDataLength }); });
function resumen(nombre: string) {
  const red = hechas.filter(x => !x.cache && x.bytes > 0);
  console.log(`\n== ${nombre}: ${red.length} peticiones al servidor, ${Math.round(red.reduce((s, x) => s + x.bytes, 0) / 1024)} KB (${hechas.length - red.length} desde la memoria del navegador)`);
  const g = new Map<string, { n: number; b: number }>();
  for (const x of red) { const k = x.url.startsWith("/_next/static") ? "código y tipografías" : x.url.startsWith("/img") ? "imágenes y video" + (x.estado === 304 ? " (304)" : "") : x.url; const v = g.get(k) || { n: 0, b: 0 }; v.n++; v.b += x.bytes; g.set(k, v); }
  for (const [k, v] of [...g].sort((a, b) => b[1].b - a[1].b)) console.log(`   ${k}: ${v.n} · ${Math.round(v.b / 1024)} KB`);
  hechas = [];
}
const abrir = async () => { await p.goto(NUEVA + "/"); await p.waitForFunction(() => document.querySelectorAll("#pipe-body tr").length > 10); await p.waitForTimeout(5000); };
await cdp.send("Network.clearBrowserCache"); hechas = [];
await abrir(); resumen("primera vez");
await abrir(); resumen("segunda vez");
await p.mouse.move(300, 300); await p.waitForTimeout(60_000); resumen("un minuto abierta y en uso");
if (process.argv.includes("--inactiva")) { await p.waitForTimeout(150_000); hechas = []; await p.waitForTimeout(120_000); resumen("dos minutos abierta sin que nadie la use"); }
const j = JSON.stringify(await leerDatos());
console.log(`\ndatos completos: ${Math.round(j.length / 1024)} KB, comprimidos ${Math.round(gzipSync(j).length / 1024)} KB`);
for (const u of ["/img/fondo/corporativo.mp4", "/img/xpansion-logo.png", "/_next/static/", "/"]) { const r = await p.evaluate(async u => { const r = await fetch(u); return [r.status, r.headers.get("cache-control")]; }, u); console.log(u, r.join(" · ")); }
await pool().query("update usuarios set activo = false where correo = $1", [CORREO]);
await nav.close(); await pool().end(); process.exit();
