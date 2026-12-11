// Prueba de cambios: hace las mismas capturas en las dos apps y compara lo que quedó guardado, campo por campo.
// También revisa las sesiones y la seguridad de la API. ESCRIBE en las dos bases: úsala solo con copias.
//   ORIGINAL=http://localhost:8790 NUEVA=http://localhost:3100 npm run prueba:cambios
import { isDeepStrictEqual } from "node:util";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pool } from "../src/server/db";
import type { Datos } from "../src/lib/tipos";
import { abrirAmbas, abrirNavegador, borrarUsuarioPrueba, CORREO, entrarComoPrueba, NUEVA, ORIGINAL } from "./navegador";
import type { Page } from "playwright-core";

mkdirSync("pruebas/salida", { recursive: true });
let bien = 0;
const fallas: string[] = [];
const revisar = (nombre: string, ok: boolean, extra: unknown = "") => { if (ok) bien++; else { fallas.push(nombre); console.log("✗", nombre, extra); } };

const nav = await abrirNavegador();
const { a, b } = await abrirAmbas(nav, new Date());
for (const p of [a, b]) p.on("dialog", d => d.accept());
const ambas = (fn: (p: Page) => Promise<unknown>) => Promise.all([fn(a), fn(b)]);
const datos = (p: Page) => p.evaluate(async () => (await fetch("/api/data", { cache: "no-store" })).json()) as Promise<Datos>;
const clic = (sel: string) => ambas(p => p.evaluate(s => (document.querySelector(s) as HTMLElement).click(), sel));
const avisos = async (nombre: string, texto: string) => {
  for (const p of [a, b]) {
    const ok = await p.waitForFunction(t => { const e = document.querySelector("#toast") as HTMLElement; return !e.hidden && e.textContent === t; }, texto, { timeout: 8000 }).then(() => true, () => false);
    revisar(`${nombre}: aviso “${texto}” (${p === a ? "original" : "web"})`, ok, ok ? "" : await p.textContent("#toast"));
  }
};

// los identificadores de altas nuevas son aleatorios en ambas: se comparan por posición y sin id
const previos = new Set([...(await datos(a)).oportunidades, ...(await datos(a)).viajes].map(x => x.id));
const limpio = (l: { id?: string }[]) => l.map(({ id, ...r }) => ({ ...r, id: id && previos.has(id) ? id : "nuevo" }));
async function comparar(nombre: string) {
  const [x, y] = await Promise.all([datos(a), datos(b)]);
  for (const col of ["oportunidades", "viajes"] as const) {
    const p = limpio(x[col]), q = limpio(y[col]);
    let detalle = `${p.length} y ${q.length} registros`;
    const i = p.findIndex((r, k) => !isDeepStrictEqual(r, q[k]));
    if (i >= 0) {
      const u = p[i] as Record<string, unknown>, w = (q[i] || {}) as Record<string, unknown>;
      detalle += " · " + [...new Set([...Object.keys(u), ...Object.keys(w)])].filter(k => !isDeepStrictEqual(u[k], w[k])).map(k => `${k}: ${JSON.stringify(u[k])} / ${JSON.stringify(w[k])}`).join(" · ").slice(0, 400);
    }
    revisar(`${nombre} (${col})`, i < 0 && p.length === q.length, detalle);
  }
}
const guardar = () => ambas(p => p.evaluate(() => (document.querySelector("#frm [type=submit]") as HTMLElement).click()));
const cerrada = () => ambas(p => p.waitForFunction(() => !document.querySelector("#frm"), undefined, { timeout: 8000 }));
const abrirFila = async (texto: string) => {
  await ambas(p => p.fill("#q", texto));
  await ambas(p => p.evaluate(() => (document.querySelector("#pipe-body tr.clickable td:nth-child(2)") as HTMLElement).click()));
  await ambas(p => p.waitForSelector("#frm"));
};

await comparar("punto de partida");
await clic("#tab-pipe");

// --- alta de cliente
await clic("#v-pipe .btn.primary");
await ambas(p => p.fill("#i-cliente", ""));
await guardar();
revisar("no deja guardar sin cliente", (await Promise.all([a, b].map(p => p.textContent("#frm-err")))).every(t => t === "Captura al menos el cliente y el viaje."));
await ambas(async p => {
  await p.fill("#i-cliente", "ZZ Cliente <b>Prueba</b> & \"Cía\" 'ñ'");
  await p.fill("#i-viaje", "Viaje Prueba · Ene 2027");
  await p.fill("#i-ciudad", "Monterrey"); // sugiere zona A
  await p.fill("#i-equipos", "2 grúas titán 30 ton"); // sugiere categoría
  await p.selectOption("#i-industria", "__otra__");
  await p.fill("#i-industria-otra", "Industria nueva");
  await p.selectOption("#i-region", "Nuevo León");
  await p.selectOption("#i-temp", "Caliente");
  await p.fill("#i-unidades", "2");
  await p.fill("#i-presu", "1.5 M");
  await p.click("#i-band [data-v='Subasta']");
  await p.click("#i-band [data-k=referido]");
  await p.fill("#i-tel", "81 1234 5678, prueba@cliente.test");
  await p.fill("#i-monto", "1234567.5");
  await p.fill("#i-paso", "Llamar");
  await p.fill("#i-fecha", "2026-12-01");
  await p.selectOption("#i-asesor", { index: 1 }); // con asesor, la etapa sube a 2
  await p.fill("#i-coment", "Primer comentario");
});
await guardar(); await avisos("alta", "Cliente agregado"); await cerrada();
await comparar("alta de cliente");

// --- edición: historial de etapa, fecha, asesor, siguiente paso y comentario
await abrirFila("ZZ Cliente");
await ambas(async p => {
  await p.selectOption("#i-etapa", "W");
  await p.fill("#i-fecha", "2026-12-20");
  await p.selectOption("#i-asesor", { index: 2 });
  await p.fill("#i-paso", "Entregar equipo");
  await p.fill("#i-coment", "Segundo comentario");
  await p.click("#i-band [data-v='Subasta']");
  await p.selectOption("#i-zona", "C");
});
await guardar(); await avisos("edición", "Cambios guardados"); await cerrada();
await comparar("edición con historial");

// --- registros existentes: guardar sin cambios y cambiar etapa en la tabla
for (const q of ["veracruz", "monterrey", "grua", "hiab", "cancun"]) {
  await ambas(p => p.fill("#q", q));
  if (!(await a.$("#pipe-body tr.clickable"))) continue;
  await abrirFila(q); await guardar(); await avisos("guardar sin cambios", "Cambios guardados"); await cerrada();
}
await comparar("guardar sin cambios");
await ambas(p => p.fill("#q", ""));
for (const [fila, etapa] of [[1, "3"], [2, "W"], [3, "L"], [1, "P"]] as const) {
  await ambas(p => p.locator("#pipe-body .inline-sel").nth(fila).selectOption(etapa));
  await avisos("etapa en tabla", "Etapa actualizada");
}
await comparar("etapa desde la tabla");

// --- viajes
await clic("#tab-trips"); await clic("#add-trip");
await ambas(p => p.fill("#t-nombre", "Viaje Prueba · Feb 2027"));
await guardar(); await avisos("viaje sin mes", "Captura el mes planeado o la fecha de inicio: el planning y el diagnóstico agrupan los viajes por mes.");
await ambas(async p => {
  await p.fill("#t-ini", "2027-02-10"); await p.fill("#t-fin", "2027-02-13"); await p.fill("#t-equipo", "David Olivas, Javier; Antonio");
  await p.fill("#t-personas", "3"); await p.fill("#t-meta", "12"); await p.fill("#t-obj", "Objetivo");
  await p.click("details.calc summary");
  for (const [id, v] of [["noches", "3"], ["dias", "4"], ["vuelo", "3500"], ["hotel", "1200.5"], ["viat", "600"], ["auto", "900"], ["comb", "2500"]]) await p.fill("#c-" + id, v);
  await p.click("#c-calc"); await p.fill("#pr-otros", "777"); await p.click("#t-vuelos");
});
const tot = await Promise.all([a, b].map(p => p.evaluate(() => document.querySelector("#tot-e")!.textContent + document.querySelector("#tot-r")!.textContent)));
revisar("calculadora de viaje", tot[0] === tot[1] && /\$/.test(tot[0]), tot);
await guardar(); await avisos("alta de viaje", "Viaje registrado"); await cerrada();
await comparar("alta de viaje");
// renombrar un viaje real arrastra a sus clientes
await ambas(p => p.evaluate(() => ([...document.querySelectorAll("#trips .trip")].find(t => t.textContent!.includes("Cancún · Ago 2026"))!.querySelector(".acts .btn:last-child") as HTMLElement).click()));
await ambas(p => p.fill("#t-nombre", "Cancún RENOMBRADO"));
await guardar(); await ambas(p => p.waitForFunction(() => !document.querySelector("#frm"), undefined, { timeout: 60_000 }));
await comparar("renombrar viaje");
await ambas(p => p.evaluate(() => ([...document.querySelectorAll("#trips .trip")].find(t => t.textContent!.includes("Viaje Prueba · Feb 2027"))!.querySelector(".acts .btn:last-child") as HTMLElement).click()));
await clic("#del"); await clic("#del"); await avisos("eliminar viaje", "Viaje eliminado"); await cerrada();

// --- eliminar cliente (dos pasos)
await clic("#tab-pipe"); await abrirFila("ZZ Cliente");
await clic("#del");
revisar("eliminar pide confirmación", (await Promise.all([a, b].map(p => p.textContent("#del")))).every(t => t === "Confirmar eliminación"));
await clic("#del"); await avisos("eliminar cliente", "Registro eliminado"); await cerrada();
await comparar("eliminar");
await ambas(p => p.fill("#q", ""));

// --- CSV y respaldos
const bajar = async (p: Page, sel: string, texto: string) => {
  const [d] = await Promise.all([p.waitForEvent("download"), p.evaluate(({ sel, texto }) => ([...document.querySelectorAll(sel)].find(x => x.textContent === texto) as HTMLElement).click(), { sel, texto })]);
  return { nombre: d.suggestedFilename(), texto: readFileSync(await d.path(), "utf8") };
};
const [c1, c2] = await Promise.all([a, b].map(p => bajar(p, "#v-pipe .btn", "Exportar CSV")));
revisar("exportar CSV idéntico", c1.texto === c2.texto && c1.nombre === c2.nombre, [c1.nombre, c2.nombre, c1.texto.length, c2.texto.length]);
const [t1, t2] = await Promise.all([a, b].map(p => bajar(p, "#dash-empty .btn", "Descargar plantilla CSV")));
revisar("plantilla CSV idéntica", t1.texto === t2.texto && t1.nombre === t2.nombre);
const csv = "﻿Cliente;Viaje;Etapa;Monto MXN;Asesor;Referido (Si/No);Zona (A/B/C);Mes de cierre (AAAA-MM)\nImportado 1;Viaje CSV;cerrado ganado;$1,250,000.50;Javier;Si;zona b;2026-11-05\n\"Importado; 2\";Viaje CSV;;;Antonio;no;;\n;sin cliente;;;;;;\n";
writeFileSync("pruebas/salida/importar.csv", csv);
await ambas(p => p.setInputFiles("#csv-file", "pruebas/salida/importar.csv"));
await avisos("importar CSV", "2 registros importados");
await comparar("importar CSV");
const [j1, j2] = await Promise.all([a, b].map(p => bajar(p, "#v-pipe .btn", "Descargar respaldo (JSON)")));
writeFileSync("pruebas/salida/respaldo.json", j1.texto);
const sinId = (t: string) => { const o = JSON.parse(t); return { ...o, oportunidades: limpio(o.oportunidades), viajes: limpio(o.viajes) }; };
revisar("respaldo JSON idéntico", isDeepStrictEqual(sinId(j1.texto), sinId(j2.texto)) && j1.nombre === j2.nombre);
await ambas(p => p.setInputFiles("#json-file", "pruebas/salida/respaldo.json"));
await avisos("restaurar", "Respaldo restaurado");
await comparar("restaurar respaldo");
writeFileSync("pruebas/salida/malo.json", "{no es json");
await ambas(p => p.setInputFiles("#json-file", "pruebas/salida/malo.json"));
await avisos("respaldo dañado", "El archivo no es un respaldo válido.");
await comparar("respaldo dañado no toca nada");

// --- otra persona guarda: aparece solo en la pantalla (revisión cada 4 s)
const primero = (await datos(b)).oportunidades[0];
const otra = await b.context().newPage();
await otra.goto(NUEVA + "/#pipe");
await otra.waitForFunction(() => document.querySelectorAll("#pipe-body tr").length > 10);
await otra.evaluate(async id => { await fetch("/api/oportunidades/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cliente: "CAMBIO DE OTRA PERSONA" }) }); }, primero.id);
revisar("los cambios de otras personas llegan solos", await b.waitForFunction(() => document.querySelector("#pipe-body")!.textContent!.includes("CAMBIO DE OTRA PERSONA"), undefined, { timeout: 9000 }).then(() => true, () => false));

// --- dos personas al mismo tiempo: no se pierde ningún cambio
await b.evaluate(async ids => { await Promise.all(ids.map((id, i) => fetch("/api/oportunidades/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notas: "simultáneo " + i }) }))); }, (await datos(b)).oportunidades.slice(1, 16).map(r => r.id));
revisar("15 cambios simultáneos quedan todos", (await datos(b)).oportunidades.slice(1, 16).every((r, i) => r.notas === "simultáneo " + i));

revisar("la bitácora anotó los cambios", (await pool().query("select 1 from bitacora b join usuarios u on u.id = b.usuario_id limit 1")).rowCount === 1);

// --- ataques y sesiones
const galleta = (await b.context().cookies()).find(c => /mh_sesion/.test(c.name))!;
revisar("cookie HttpOnly, Secure, SameSite", galleta.httpOnly && galleta.secure && galleta.sameSite === "Lax" && galleta.name.startsWith("__Host-"), galleta.name);
const ck = `${galleta.name}=${galleta.value}`;
const pide = (ruta: string, o: RequestInit & { headers?: Record<string, string> } = {}) => fetch(NUEVA + ruta, { redirect: "manual", ...o });
for (const ruta of ["/api/data", "/api/rev", "/img/asesores/david-olivas.jpg", "/img/fondo/01-ventas.jpg"]) revisar(`sin sesión no entrega ${ruta}`, (await pide(ruta)).status === 401);
const inicio = await pide("/");
revisar("sin sesión manda a /entrar", inicio.status === 307 && /\/entrar$/.test(inicio.headers.get("location") || ""), inicio.status);
for (const [met, ruta] of [["POST", "/api/oportunidades"], ["PUT", "/api/data"], ["PATCH", "/api/viajes/x"], ["DELETE", "/api/oportunidades/x"]]) revisar(`sin sesión no deja ${met}`, (await pide(ruta, { method: met, headers: { Origin: NUEVA }, body: met === "DELETE" ? undefined : "{}" })).status === 401);
const [tk, vence, fir] = galleta.value.split(".");
for (const [n, v] of [["firma alterada", `${tk}.${vence}.${fir.slice(0, -2)}AA`], ["vencimiento alterado", `${tk}.${+vence + 1e9}.${fir}`], ["token alterado", `${tk.slice(0, -2)}AA.${vence}.${fir}`]]) revisar("rechaza cookie con " + n, (await pide("/api/data", { headers: { Cookie: `${galleta.name}=${v}` } })).status === 401);
revisar("la cookie buena sí entra", (await pide("/api/rev", { headers: { Cookie: ck } })).status === 200);
const con = (met: string, ruta: string, body: string, origen: string | null = NUEVA) => pide(ruta, { method: met, headers: { Cookie: ck, "Content-Type": "application/json", ...(origen ? { Origin: origen } : {}) }, body }).then(r => r.status);
revisar("rechaza cambios desde otro sitio", (await con("POST", "/api/oportunidades", "{}", "https://malo.test")) === 403 && (await con("PUT", "/api/data", "{}", null)) === 403);
const antes = await datos(b);
for (const [n, st, cuerpo, ruta, met] of [
  ["sin cliente", 400, '{"etapa":"1"}', "/api/oportunidades", "POST"], ["JSON roto", 400, "{", "/api/oportunidades", "POST"], ["lista con un elemento malo", 400, '[{"cliente":"x","etapa":"1"},5]', "/api/oportunidades", "POST"],
  ["colección inexistente", 404, "{}", "/api/usuarios", "POST"], ["registro inexistente", 404, '{"notas":"x"}', "/api/oportunidades/noexiste", "PATCH"], ["respaldo que no es respaldo", 400, "[]", "/api/data", "PUT"],
  ["inyección en la ruta", 404, '{"notas":"x"}', "/api/oportunidades/" + encodeURIComponent("' or 1=1 --"), "PATCH"],
] as const) { const r = await con(met, ruta, cuerpo); revisar(`rechaza ${n}`, r === st, r); }
revisar("los rechazos no cambiaron nada", isDeepStrictEqual(antes, await datos(b)));
revisar("el texto con HTML no se ejecuta", !(await b.$("#pipe-body td b b")));
const h = (await pide("/entrar")).headers;
revisar("encabezados de seguridad", !!h.get("content-security-policy")?.includes("frame-ancestors 'none'") && h.get("x-frame-options") === "DENY" && h.get("x-content-type-options") === "nosniff" && !h.get("x-powered-by"));

// ligas de activación y contraseñas
const ctx = await nav.newContext(), otraP = await ctx.newPage();
await otra.close();
const { clave, liga } = await entrarComoPrueba(otraP);
revisar("cambiar la contraseña cierra las sesiones anteriores", (await pide("/api/rev", { headers: { Cookie: ck } })).status === 401);
const jsonPost = (ruta: string, d: object) => pide(ruta, { method: "POST", headers: { Origin: NUEVA, "Content-Type": "application/json" }, body: JSON.stringify(d) });
revisar("la liga no se puede usar dos veces", (await jsonPost("/api/sesion/activar", { token: liga.split("#")[1], clave: "otraclavelarga123" })).status === 400);
revisar("rechaza contraseñas cortas", (await jsonPost("/api/sesion/activar", { token: "x".repeat(43), clave: "corta" })).status === 400);
const guardado = JSON.stringify((await pool().query("select * from usuarios u left join sesiones s on s.usuario_id = u.id where correo = $1", [CORREO])).rows);
const galleta2 = (await ctx.cookies()).find(c => /mh_sesion/.test(c.name))!;
revisar("la base no guarda contraseña ni token en claro", !guardado.includes(clave) && !guardado.includes(galleta2.value.split(".")[0]) && guardado.includes("scrypt$"));
await otraP.click("#salir-btn"); await otraP.waitForURL("**/entrar");
revisar("cerrar sesión la invalida en el servidor", (await pide("/api/rev", { headers: { Cookie: `${galleta2.name}=${galleta2.value}` } })).status === 401);
const estados: number[] = [];
for (let i = 0; i < 6; i++) estados.push((await jsonPost("/api/sesion", { correo: CORREO, clave: "incorrecta" + i })).status);
revisar("bloquea tras 5 intentos fallidos", estados.slice(0, 5).every(s => s === 401) && estados[5] === 429, estados);
revisar("bloqueado, ni con la contraseña correcta", (await jsonPost("/api/sesion", { correo: CORREO, clave })).status === 429);
await pool().query("delete from intentos");
await pool().query("update usuarios set activo = false where correo = $1", [CORREO]);
revisar("un usuario dado de baja no entra", (await jsonPost("/api/sesion", { correo: CORREO, clave })).status === 401);
revisar("un correo que no existe responde igual", (await jsonPost("/api/sesion", { correo: "nadie@pipeline.test", clave })).status === 401);
revisar("la pantalla con sesión cerrada manda a entrar", await b.waitForURL("**/entrar", { timeout: 9000 }).then(() => true, () => false));

const resp = await pool().query("select motivo, count(*)::int n from respaldos group by motivo order by motivo");
revisar("hay respaldo diario y antes de restaurar", resp.rows.length === 2, resp.rows);

await nav.close();
await borrarUsuarioPrueba();
await pool().end();
console.log(`\n${bien} pruebas correctas, ${fallas.length} fallas. (original: ${ORIGINAL})`);
process.exit(fallas.length ? 1 : 0);
