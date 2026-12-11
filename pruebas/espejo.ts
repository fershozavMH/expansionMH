// Prueba espejo: abre la app original y la web con los mismos datos y el mismo reloj, y las compara pantalla por pantalla.
//   ORIGINAL=http://localhost:8790 NUEVA=http://localhost:3100 npm run prueba:espejo
// No escribe datos (solo crea y borra su propio usuario de prueba).
import { mkdirSync } from "node:fs";
import { pool } from "../src/server/db";
import { abrirAmbas, abrirNavegador, borrarUsuarioPrueba, retrato } from "./navegador";
import type { Page } from "playwright-core";

const VISTAS = ["dash", "pipe", "trips", "plan", "diag", "r26", "r25", "comp", "meta"];
const SALIDA = "pruebas/salida";
mkdirSync(SALIDA, { recursive: true });

// únicos textos que cambian a propósito: en la web ya no existen public/datos ni "Iniciar Pipeline"
const igualar = (s: string) => s.replace("public/datos/diagnosticos.js", "src/datos/diagnosticos.ts");

const nav = await abrirNavegador();
const ahora = new Date();
const { a, b } = await abrirAmbas(nav, ahora);
const errores: string[] = [];
b.on("pageerror", e => errores.push(String(e)));
b.on("console", m => { if (m.type() === "error") errores.push(m.text()); });

// mismas cajas con un margen de 1 px (redondeo de fracciones de píxel al partir un texto)
const CAJA = /\[(-?\d+),(-?\d+),(-?\d+),(-?\d+)\]/;
function iguales(x: string, y: string | undefined) {
  if (x === y) return true;
  if (x.startsWith("span .mono [") && y?.startsWith("span .mono [")) return true; // la ruta del archivo de diagnósticos, que cambió
  const p = CAJA.exec(x), q = CAJA.exec(y || "");
  return !!p && !!q && x.replace(CAJA, "") === y!.replace(CAJA, "") && [1, 2, 3, 4].every(i => Math.abs(+p[i] - +q[i]) <= 1);
}

let comparaciones = 0, elementos = 0;
const diferentes: string[] = [];
const ambas = (fn: (p: Page) => Promise<unknown>) => Promise.all([fn(a), fn(b)]);

async function comparar(nombre: string, sel: string, cajas = true) {
  const [x, y] = await Promise.all([retrato(a, sel, cajas), retrato(b, sel, cajas)]);
  comparaciones++;
  elementos += x.length;
  const i = x.findIndex((l, k) => !iguales(igualar(l), y[k]));
  if (i < 0 && x.length === y.length) return;
  const k = i < 0 ? x.length : i;
  diferentes.push(nombre);
  if (diferentes.length <= 15) console.log(`✗ ${nombre} (${x.length} y ${y.length} elementos)\n   original: ${x[k]}\n   web:      ${y[k]}`);
}
const opciones = (id: string) => a.$$eval(`#${id} option`, os => os.map(o => (o as HTMLOptionElement).value));
const pestana = (v: string) => ambas(p => p.evaluate(x => (document.querySelector("#tab-" + x) as HTMLElement).click(), v));
const tema = (t: string) => ambas(p => p.evaluate(x => { if (document.documentElement.dataset.theme !== x) (document.querySelector("#theme-btn") as HTMLElement).click(); }, t));
const clic = (sel: string, i = 0) => ambas(p => p.evaluate(({ sel, i }) => (document.querySelectorAll(sel)[i] as HTMLElement).click(), { sel, i }));
const elegir = (id: string, v: string) => ambas(p => p.selectOption("#" + id, v));
const cerrar = () => ambas(p => p.keyboard.press("Escape"));

// 1. las 9 pestañas, en oscuro y claro, en computadora, tableta y celular
for (const [w, h] of [[1440, 900], [820, 1180], [390, 844]]) {
  await ambas(p => p.setViewportSize({ width: w, height: h }));
  for (const t of ["dark", "light"]) {
    await tema(t);
    for (const v of VISTAS) {
      await pestana(v);
      await ambas(p => p.evaluate(() => scrollTo(0, 0)));
      await comparar(`${v} ${t} ${w}px`, "main");
      await comparar(`encabezado ${v} ${t} ${w}px`, "header.top");
      if (t === "dark" && w !== 820) {
        await a.screenshot({ path: `${SALIDA}/${v}-${w}-original.png` });
        await b.screenshot({ path: `${SALIDA}/${v}-${w}-web.png` });
      }
    }
  }
}
await ambas(p => p.setViewportSize({ width: 1440, height: 900 }));
await tema("dark");
console.log("Pestañas:", comparaciones, "comparaciones");

// 2. todas las opciones de todos los filtros
await pestana("dash");
for (const v of await opciones("focus-trip")) { await elegir("focus-trip", v); await comparar("viaje en foco " + v, "#focus"); }
await pestana("pipe");
for (const id of ["f-trip", "f-adv", "f-stage", "f-type", "f-zona", "f-cat"]) {
  for (const v of await opciones(id)) { await elegir(id, v); await comparar(`filtro ${id}=${v}`, "#v-pipe", false); }
  await elegir(id, "");
}
for (const q of ["grua", "monterrey", "a", "zzzz", ""]) { await ambas(p => p.fill("#q", q)); await comparar(`buscar "${q}"`, "#v-pipe", false); }
await clic("#f-prio"); await comparar("solo prioritarios", "#v-pipe", false); await clic("#f-prio");
await clic("#f-grupo"); await comparar("sin agrupar", "#v-pipe");
await pestana("diag");
for (const v of await opciones("dg-sel")) { await elegir("dg-sel", v); await comparar("diagnóstico " + v, "#v-diag"); }
await elegir("dg-sel", "__general__");
for (const [d, h] of [["2026-09", ""], ["", "2026-09"], ["2026-08", "2026-10"], ["2024-01", "2024-02"], ["", ""]]) {
  await ambas(async p => { await p.fill("#dg-desde", d); await p.fill("#dg-hasta", h); });
  await comparar(`diagnóstico de ${d} a ${h}`, "#v-diag");
}
for (const id of ["rp2026-mes", "rp2025-mes", "pc-mes"]) {
  await pestana({ "rp2026-mes": "r26", "rp2025-mes": "r25", "pc-mes": "meta" }[id]!);
  for (const v of await opciones(id)) { await elegir(id, v); await comparar(`${id}=${v}`, "main"); }
}
await pestana("plan");
for (const x of ["2026-06", "2026-08", "2026-10", "2027-01", ""]) { await ambas(p => p.fill("#pl-ini", x)); await comparar("semestre desde " + x, "#v-plan"); }
console.log("Filtros:", comparaciones, "comparaciones");

// 3. la ficha de cada cliente, de cada viaje y las altas
await pestana("pipe");
const filas = await a.$$eval("#pipe-body tr", l => l.length);
for (let i = 0; i < filas; i++) {
  await clic("#pipe-body tr > td:nth-child(2)", i);
  await comparar(`ficha del cliente ${i + 1}`, "#drawer-host", i % 10 === 0);
  if (i === 0) { await a.screenshot({ path: `${SALIDA}/ficha-original.png` }); await b.screenshot({ path: `${SALIDA}/ficha-web.png` }); }
  await cerrar();
}
await clic("#v-pipe .btn.primary"); await comparar("alta de cliente", "#drawer-host"); await cerrar();
await pestana("trips");
const viajes = await a.$$eval("#trips .trip", l => l.length);
for (let i = 0; i < viajes; i++) { await clic("#trips .acts .btn:last-child", i); await comparar(`ficha del viaje ${i + 1}`, "#drawer-host"); await cerrar(); }
await clic("#add-trip"); await comparar("alta de viaje", "#drawer-host"); await cerrar();
await pestana("plan");
await clic("#pl-new"); await comparar("planear viaje", "#drawer-host"); await cerrar();
// visitas del diagnóstico detallado
await pestana("diag");
for (const v of await opciones("dg-sel")) {
  await elegir("dg-sel", v);
  const n = await a.$$eval("#dg-body tr.clickable td.mono", l => l.length);
  for (let i = 0; i < n; i++) { await clic("#dg-body tr.clickable td.mono", i); await comparar(`visita ${i + 1} de ${v}`, "#drawer-host"); await cerrar(); }
}

// 4. los clics llevan al mismo lugar
await elegir("dg-sel", "__general__");
await clic("#dg-body .refs .ref"); await comparar("abrir cliente desde el diagnóstico", "#drawer-host"); await cerrar();
await clic("#dg-body tr.clickable", 1); await comparar("ir a un viaje desde el diagnóstico", "#v-diag");
await pestana("dash");
await clic("#alerts .alert"); await comparar("abrir alerta", "#drawer-host"); await cerrar();
await clic("#agenda-body tr"); await comparar("abrir agenda", "#drawer-host"); await cerrar();
await pestana("trips");
await clic("#trips .acts .btn:first-child", 2); await comparar("ver viaje en pipeline", "main");
await pestana("plan");
await clic("#pl-body .pcard"); await comparar("abrir viaje del calendario", "#drawer-host"); await cerrar();

await nav.close();
await borrarUsuarioPrueba();
await pool().end();
console.log(`\n${comparaciones} comparaciones, ${elementos.toLocaleString("es-MX")} elementos revisados, ${diferentes.length} con diferencias, ${errores.length} errores de consola.`);
if (diferentes.length > 15) console.log("Otras:", diferentes.slice(15).join(" | ").slice(0, 2000));
errores.slice(0, 5).forEach(e => console.log("consola:", e));
process.exit(diferentes.length || errores.length ? 1 : 0);
