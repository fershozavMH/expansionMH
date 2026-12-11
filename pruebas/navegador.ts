// Piezas comunes de las pruebas en navegador: abrir las dos apps con el mismo reloj y entrar con un usuario temporal.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { pool } from "../src/server/db";

export const ORIGINAL = process.env.ORIGINAL || "http://localhost:8790";
export const NUEVA = process.env.NUEVA || "http://localhost:3100";
export const CORREO = "prueba-espejo@pipeline.test";
// solo contra esta computadora: estas pruebas escriben y borran datos
for (const u of [ORIGINAL, NUEVA]) if (new URL(u).hostname !== "localhost") throw new Error("Las pruebas solo corren contra localhost.");
if (!/@(127\.0\.0\.1|localhost):/.test(process.env.DATABASE_URL || "")) throw new Error("Las pruebas solo corren con la base local.");

export const abrirNavegador = () => chromium.launch({ channel: "chrome" });

export async function borrarUsuarioPrueba() {
  await pool().query("delete from bitacora where usuario_id in (select id from usuarios where correo = $1)", [CORREO]);
  await pool().query("delete from usuarios where correo = $1", [CORREO]);
  await pool().query("delete from intentos");
}

/** Recorre el alta real: liga de un solo uso, elegir contraseña y entrar. Devuelve la contraseña temporal. */
export async function entrarComoPrueba(pagina: Page) {
  await borrarUsuarioPrueba();
  const salida = execFileSync(process.execPath, ["--import", "tsx", "scripts/usuario.ts", "alta", CORREO, "Prueba Espejo"], { encoding: "utf8", env: { ...process.env, SITIO: NUEVA } });
  const liga = /http\S+/.exec(salida)![0], clave = randomBytes(15).toString("base64url");
  await pagina.goto(liga);
  await pagina.fill("[name=clave]", clave);
  await pagina.fill("[name=repite]", clave);
  await pagina.click("[type=submit]");
  await pagina.waitForURL("**/entrar?lista=1");
  await pagina.fill("[name=correo]", CORREO);
  await pagina.fill("[name=clave]", clave);
  await pagina.click("[type=submit]");
  await pagina.waitForSelector("#v-dash", { state: "attached" });
  return { clave, liga };
}

export async function abrirAmbas(nav: Browser, ahora: Date) {
  const ctx = async () => nav.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-MX", timezoneId: "America/Mexico_City", reducedMotion: "reduce" });
  const a = await (await ctx()).newPage(), b = await (await ctx()).newPage();
  // tsx nombra las funciones con __name; en la página hay que definirlo
  for (const p of [a, b]) await p.addInitScript("globalThis.__name = f => f");
  await entrarComoPrueba(b);
  for (const p of [a, b]) await p.clock.setFixedTime(ahora);
  await a.goto(ORIGINAL + "/#dash");
  await b.goto(NUEVA + "/#dash");
  for (const p of [a, b]) {
    await p.waitForFunction(() => document.querySelectorAll("#pipe-body tr").length > 10);
    await p.addStyleTag({ content: "#salir-btn{display:none!important} *{transition:none!important;animation:none!important}" });
    // las tipografías se cargan al usarse por primera vez: se piden todas para medir lo mismo en ambas
    await p.evaluate(async () => { await Promise.all([...document.fonts].map(t => t.load().catch(() => {}))); await document.fonts.ready; });
  }
  return { a, b };
}

/** "Retrato" de una parte de la pantalla: etiquetas, clases, estilos, textos y valores; con cajas=true, también posición y tamaño. */
export function retrato(p: Page, sel: string, cajas: boolean) {
  return p.evaluate(({ sel, cajas }) => {
    const out: string[] = [];
    const raiz = document.querySelector(sel);
    if (!raiz) return ["(no existe " + sel + ")"];
    const andar = (el: Element) => {
      if (el.id === "salir-btn") return; // el botón de cerrar sesión solo existe en la web
      if ((el as HTMLElement).hidden && !el.matches("section")) return; // lo oculto no se ve; las secciones sí se anotan
      const h = el as HTMLElement, partes = [el.tagName.toLowerCase()];
      const cls = [...el.classList].sort().join(".");
      if (cls) partes.push("." + cls);
      if (el.id) partes.push("#" + el.id);
      const est = h.style?.cssText;
      if (est) partes.push(`{${est}}`);
      for (const a of ["title", "placeholder", "type", "aria-label", "aria-pressed", "colspan", "list", "rows", "min", "step", "role"]) if (el.getAttribute(a)) partes.push(`${a}=${el.getAttribute(a)}`);
      for (const a of ["hidden", "disabled", "open"]) if ((h as unknown as Record<string, unknown>)[a]) partes.push(a);
      if (el.matches("input,select,textarea")) partes.push(`valor=${(h as HTMLInputElement).value}`, String(!!(h as HTMLInputElement).checked));
      if (el.matches("img")) partes.push(`src=${new URL((h as HTMLImageElement).src).pathname}`);
      if (cajas && h.offsetParent && !el.matches("option")) {
        const c = el.getBoundingClientRect(), s = getComputedStyle(el);
        partes.push(`[${[c.x, c.y + scrollY, c.width, c.height].map(n => Math.round(n)).join(",")}]`, s.color, s.backgroundColor, s.fontSize, s.fontWeight);
      }
      out.push(partes.join(" "));
      if ((el as HTMLElement).hidden) return;
      let txt = "";
      const soltar = () => { const t = txt.replace(/\s+/g, " ").trim(); if (t) out.push("« " + t); txt = ""; };
      el.childNodes.forEach(n => {
        if (n.nodeType === 3) txt += n.textContent;
        else if (n.nodeType === 1) { soltar(); andar(n as Element); }
      });
      soltar();
    };
    andar(raiz);
    return out;
  }, { sel, cajas });
}
