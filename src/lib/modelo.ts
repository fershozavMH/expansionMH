// Reglas y cálculos de la app original (public/app.js), sin cambios de comportamiento.
import { ACTIVE, CAT_RULES, DEMANDA, GASTOS, RIESGOS_AUTO, SENALES_AUTO, STAGES, ZONA_A } from "./constantes";
import {
  addMonths, cliKey, daysSince, fmtDate, fmtMes, fmtMXN, norm, num, pd, plural as pl, sinAcentos, sumMonto, telKey, thisMonth, today, topCount, unicos,
} from "./formato";
import type { Configuracion, Datos, Diagnostico, Gastos, Movimiento, Oportunidad as Fila, Precierre, Viaje, Visita } from "./tipos";

export interface Estatus { lvl: "ok" | "warn" | "bad"; txt: string }
export interface Alerta { lvl: string; t: Viaje | null; titulo: string; detalle: string }
export interface GrupoAlertas { lvl: string; t: Viaje; items: Alerta[] }
export interface Opcion { v: string; l: string }

export const stageName = (k?: string) => (STAGES.find(s => s.k === k) || { n: "—" }).n;
export const stageCls = (k?: string) => (STAGES.find(s => s.k === k) || { c: "" }).c;
export const zonaAuto = (r: { ciudad?: string; region?: string; viaje?: string }) =>
  ZONA_A.test(((r.ciudad || "") + " " + (r.region || "")).trim() || r.viaje || "") ? "A" : "B";
export const zonaDe = (r: Fila) => r.zona || zonaAuto(r);
export const catAuto = (r: { equipos?: string }) => { const t = r.equipos || ""; for (const [re, c] of CAT_RULES) if (re.test(t)) return c; return ""; };
export const catDe = (r: Fila) => r.categoria || catAuto(r);
export const esVentaPrevia = (r: Fila) => /^ventas previas/i.test(r.viaje || "");
export const sumG = (o?: Gastos) => (o ? GASTOS.reduce((a, [k]) => a + num(o[k]), 0) : 0);
export const tripMes = (t?: Viaje) => ((t && t.fechaInicio) || "").slice(0, 7) || (t && t.mes) || "";
export const tripDias = (t: Viaje) => {
  const a = pd(t.fechaInicio), b = pd(t.fechaFin);
  return a && b ? Math.round((b.getTime() - a.getTime()) / 864e5) + 1 : num((t.calc || {}).dias);
};
export const daysTo = (t: Viaje) => { const a = pd(t.fechaInicio); return a ? Math.round((a.getTime() - today().getTime()) / 864e5) : null; };
export const equipoDe = (t: Viaje) => (t.equipo || "").split(/[,;\/]| y /).map(x => x.trim()).filter(Boolean);
// si se usa ";" los nombres se muestran como grupos (Grupo 1, Grupo 2…)
export const gruposEquipo = (t: Viaje) =>
  (t.equipo || "").split(";").map(g => g.split(/[,\/]| y /).map(x => x.trim()).filter(Boolean)).filter(g => g.length);

export function status(r: Fila): Estatus | null {
  const t = today(), d = pd(r.fechaSiguientePaso);
  if (!ACTIVE.has(r.etapa)) return null;
  if (!r.asesor) return { lvl: "bad", txt: "Sin asesor asignado" };
  if (!r.siguientePaso || !d) return { lvl: "bad", txt: "Sin siguiente paso fechado" };
  if (d < t) return { lvl: "bad", txt: "Siguiente paso vencido (" + fmtDate(r.fechaSiguientePaso) + ")" };
  const ds = daysSince(r.actualizado);
  if (ds !== null && ds > 7) return { lvl: "warn", txt: "Sin actualización hace " + ds + " días" };
  return { lvl: "ok", txt: "Al día" };
}

export const prioMes = (r: Partial<Fila>) => r.prioridadMes || (r.prioridadOct ? "2026-10" : "");
export const esPrio = (r: Partial<Fila>) => { const m = prioMes(r); return !!m && m >= thisMonth(); };
export const prioSrc = (r: Fila): [string, string] =>
  esPrio(r) || r.temperatura === "Caliente" ? ["Alta", "warn"] : r.temperatura === "Tibio" ? ["Media", "s3"] : r.temperatura === "Frío" ? ["Baja", ""] : ["Por definir", ""];
export const ordenPrio = (r: Fila) => ["Alta", "Media", "Baja", "Por definir"].indexOf(prioSrc(r)[0]);

export const porFechaAsc = (h: Movimiento[]) => h.sort((a, b) => String(a.fecha || "").localeCompare(String(b.fecha || "")));
export function histDe(r: Partial<Fila>): Movimiento[] {
  const h = Array.isArray(r.historial) ? r.historial.slice() : [];
  if (!h.length && (r.siguientePaso || "").trim())
    h.push({ tipo: "migrado", origen: "Registro anterior", autor: "Sin autor registrado", fecha: r.actualizado || r.creado || "", texto: r.siguientePaso!.trim() });
  return h.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
}

export function mesesOpc(desde: string, n: number): Opcion[] {
  return Array.from({ length: n }, (_, i) => { const m = addMonths(desde, i); return { v: m, l: fmtMes(m) }; });
}
export function ventanaOpc(): Opcion[] {
  const y = +thisMonth().slice(0, 4), o = [{ v: "", l: "Sin definir" }].concat(mesesOpc(thisMonth(), 12));
  [y, y + 1].forEach(a => { o.push({ v: a + "-S1", l: "1er semestre " + a }, { v: a + "-S2", l: "2º semestre " + a }); });
  return o;
}

/** El campo viene del CRM: no se edita desde la ficha. */
export const bloq = (r: Partial<Fila>, k: string) => !!(r.crm && r.crm[k] != null && r.crm[k] !== "");
export const isLtv = (r: Fila) => r.tipo === "Existente";
export const isCac = (r: Fila) => r.tipo === "Nuevo" || r.tipo === "Potencial";
export const optOf = (r: Fila) => ["3", "4", "W", "L"].includes(r.etapa) || num(r.opciones) > 0;
export const fechaCompra = (r: Fila) => r.mesCierre || (r.actualizado || "").slice(0, 7);
export const serieDe = (r: Fila) => { const m = /Serie:?\s*([A-Z0-9][A-Z0-9.\-]*)/i.exec(r.notas || ""); return m ? m[1].replace(/\.$/, "") : ""; };
// registro principal del cliente: la oportunidad abierta más reciente; si no hay, la última compra
export const principal = (l: Fila[]) =>
  l.slice().sort((a, b) => (+ACTIVE.has(b.etapa) - +ACTIVE.has(a.etapa)) || String(b.actualizado || "").localeCompare(String(a.actualizado || "")))[0];

export function tripRange(t?: { fechaInicio?: string; fechaFin?: string } | null) {
  if (!t || !t.fechaInicio) return "";
  return fmtDate(t.fechaInicio) + (t.fechaFin && t.fechaFin !== t.fechaInicio ? " – " + fmtDate(t.fechaFin) : "") + " " + t.fechaInicio.slice(0, 4);
}

export const alertasDe = (l: Fila[]) => l.filter(r => { const s = status(r); return s && s.lvl !== "ok"; }).length;

export function statsOf(rs: Fila[]) {
  const act = rs.filter(r => ACTIVE.has(r.etapa));
  const ltv = rs.filter(isLtv).length, cac = rs.filter(isCac).length;
  return {
    rs, act, n: rs.length, clients: new Set(rs.map(r => norm(r.cliente || ""))).size, ltv, cac, sc: rs.length - ltv - cac,
    asesor: rs.filter(r => r.asesor).length, opt: rs.filter(optOf).length, neg: rs.filter(r => r.etapa === "4").length,
    won: rs.filter(r => r.etapa === "W"), lost: rs.filter(r => r.etapa === "L").length, pause: rs.filter(r => r.etapa === "P").length,
    pipe: sumMonto(act), alerts: alertasDe(rs),
    vig: act.filter(r => status(r)?.lvl === "ok").length,
  };
}
export type Stats = ReturnType<typeof statsOf>;

export function demandaDe(rs: Fila[]) {
  const out = DEMANDA.map(([t, re]) => ({ t, list: rs.filter(r => re.test(r.equipos || "")) })).filter(x => x.list.length);
  const otros = rs.filter(r => (r.equipos || "").trim() && !DEMANDA.some(([, re]) => re.test(r.equipos!)));
  if (otros.length) out.push({ t: "Otros equipos", list: otros });
  return out.sort((a, b) => b.list.length - a.list.length);
}
export type Demanda = ReturnType<typeof demandaDe>;

export interface Hallazgo { ti: string; de: string; list: Fila[] }
const hallazgos = (reglas: [string, RegExp, string][], rs: Fila[]): Hallazgo[] =>
  reglas.map(([ti, re, de]) => ({ ti, de, list: rs.filter(r => re.test([r.equipos, r.notas, r.presupuesto, r.ventana].join(" "))) })).filter(x => x.list.length);
export const riesgosDe = (rs: Fila[]) => hallazgos(RIESGOS_AUTO, rs);
export function senalesDe(s: Stats) {
  const out = hallazgos(SENALES_AUTO, s.rs);
  if (s.ltv) out.unshift({ ti: "Clientes de cartera (LTV)", de: "Oportunidades de recompra con clientes existentes.", list: s.rs.filter(isLtv) });
  return out;
}

export function resumenAuto(nm: string, t: Viaje | undefined, s: Stats, dem: Demanda) {
  const ciudades = unicos(s.rs.map(r => r.ciudad).filter(Boolean));
  const temps = topCount(s.rs.map(r => r.temperatura), 4).map(([k, v]) => `${v} ${k.toLowerCase()}`);
  const inds = topCount(s.rs.map(r => r.industria), 3).map(([k]) => k);
  const conMonto = s.act.filter(r => num(r.monto) > 0).length;
  const p: string[] = [];
  p.push(`${tripRange(t) ? "Del " + tripRange(t) + ", e" : "E"}n ${ciudades.length ? ciudades.join(", ") : (t && t.region) || nm} se ${s.n === 1 ? "registró" : "registraron"} ${pl(s.n, "oportunidad", "oportunidades")} con ${pl(s.clients, "cliente", "clientes")}. Clientes existentes (LTV): ${s.ltv}; nuevos o potenciales (CAC): ${s.cac}${s.sc ? `; sin clasificar: ${s.sc}` : ""}${temps.length ? `. Por temperatura: ${temps.join(", ")}` : ""}.`);
  p.push(`Avance: con asesor ${s.asesor} de ${s.n}; con opciones enviadas ${s.opt}; en negociación ${s.neg}; ganados ${s.won.length}${s.won.length && sumMonto(s.won) ? ` (${fmtMXN(sumMonto(s.won))} MXN)` : ""}; perdidos ${s.lost}; en pausa ${s.pause}. Pipeline activo estimado: ${s.pipe ? fmtMXN(s.pipe) : "$0"} MXN${s.act.length ? ` (${conMonto} de ${s.act.length} activos con monto capturado)` : ""}.`);
  if (dem.length || inds.length) p.push(`${dem.length ? `Lo más pedido: ${dem.slice(0, 3).map(d => `${d.t.toLowerCase()} (${d.list.length})`).join(", ")}. ` : ""}${inds.length ? `Industrias principales: ${inds.join(", ")}.` : ""}`);
  return p;
}

export interface Paso { titulo: string; list: Fila[]; detalle: string }
export function pasosSugeridos(s: Stats): Paso[] {
  const a = s.act, P: Paso[] = [];
  const add = (titulo: string, list: Fila[], detalle: string) => { if (list.length) P.push({ titulo: `${titulo} (${list.length})`, list, detalle }); };
  add("Asignar asesor", a.filter(r => !r.asesor), "Primer paso del seguimiento: sin asesor no hay responsable.");
  add("Reprogramar pasos vencidos", a.filter(r => /vencido/.test(status(r)?.txt || "")), "El siguiente paso ya pasó de fecha.");
  add("Definir siguiente paso con fecha", a.filter(r => r.asesor && (!r.siguientePaso || !pd(r.fechaSiguientePaso))), "Tienen asesor pero no un compromiso fechado.");
  add("Reagendar citas no realizadas", s.rs.filter(r => /cita pendiente|no se realiz/i.test(r.notas || "") && r.etapa !== "L"), "Citas que no se concretaron durante la gira.");
  add("Clasificar LTV / CAC", s.rs.filter(r => !isLtv(r) && !isCac(r)), "Sin tipo de cliente no cuentan para la meta 50/50.");
  add("Enviar opciones a prospectos calientes", a.filter(r => r.temperatura === "Caliente" && !optOf(r)), "Calientes que todavía no reciben opciones.");
  add("Levantar requerimiento de equipo", a.filter(r => !(r.equipos || "").trim()), "No hay equipo solicitado registrado.");
  add("Completar datos de contacto", s.rs.filter(r => !(r.tel || "").trim() || /pendiente/i.test(r.tel || "")), "Falta teléfono o correo.");
  add("Capturar monto de lo ganado", s.won.filter(r => !(num(r.monto) > 0)), "Ganados sin monto: no suman al resultado del viaje.");
  return P;
}

export const normAdv = (n?: string) => {
  const x = sinAcentos(n);
  if (!x || x === "--") return "";
  if (x.startsWith("ivan")) return "Iván López";
  if (x.startsWith("javier") || x.startsWith("jose javier")) return "Javier López";
  if (x.startsWith("martin")) return "Martín González";
  if (x.startsWith("antonio")) return "Antonio Montes";
  if (x.startsWith("angel")) return "Ángel Medina";
  return x.charAt(0).toUpperCase() + x.slice(1);
};
// asesor(es) de una venta: del texto "Vendedores: A | B."; si no está, del campo asesor
export const sellersOf = (r: Fila) => {
  const m = /Vendedor(?:es)?: ([^.]+)\./.exec(r.notas || "");
  const l = (m ? m[1].split(/[,|\/]/) : [r.asesor || ""]).map(normAdv).filter(Boolean);
  return l.length ? l : ["Sin asesor"];
};
// las ventas compartidas se reparten por partes iguales
export const advShare = (list: Fila[]) => {
  const o: Record<string, { n: number; m: number }> = Object.create(null); // sin prototipo: un asesor llamado "__proto__" es solo un texto
  list.forEach(r => { const s = sellersOf(r); s.forEach(a => { o[a] = o[a] || { n: 0, m: 0 }; o[a].n += 1 / s.length; o[a].m += num(r.monto) / s.length; }); });
  return o;
};

function overlaps(a: Viaje, b: Viaje) {
  const a0 = pd(a.fechaInicio), a1 = pd(a.fechaFin || a.fechaInicio), b0 = pd(b.fechaInicio), b1 = pd(b.fechaFin || b.fechaInicio);
  if (a0 && b0) return a0 <= b1! && b0 <= a1!;
  return !!tripMes(a) && tripMes(a) === tripMes(b); // sin fechas: mismo mes = posible simultáneo
}
const ORDEN_ALERTA: Record<string, number> = { bad: 0, warn: 1, good: 2, info: 3 };
// una tarjeta por viaje con sus pendientes (severidad = la más alta); las alertas generales van aparte
export function agruparAlertas(A: Alerta[]): (Alerta | GrupoAlertas)[] {
  const out: (Alerta | GrupoAlertas)[] = [], by = new Map<string, GrupoAlertas>();
  A.forEach(a => {
    if (!a.t) { out.push(a); return; }
    let g = by.get(a.t.nombre);
    if (!g) { g = { lvl: a.lvl, t: a.t, items: [] }; by.set(a.t.nombre, g); out.push(g); }
    g.items.push(a);
    if (ORDEN_ALERTA[a.lvl] < ORDEN_ALERTA[g.lvl]) g.lvl = a.lvl;
  });
  return out.sort((a, b) => ORDEN_ALERTA[a.lvl] - ORDEN_ALERTA[b.lvl]);
}

/** Todo lo que depende de los registros cargados. Se vuelve a crear cada vez que cambian los datos. */
export function crearModelo(datos: Pick<Datos, "oportunidades" | "viajes">, cfg: Configuracion, loaded: boolean) {
  const rows = datos.oportunidades, trips = datos.viajes, DIAGS = cfg.diagnosticos;

  const tripOf = (n?: string): Partial<Viaje> => trips.find(t => t.nombre === n) || {};
  const tripRec = (n: string): Viaje => ({ nombre: n, ...tripOf(n) });
  // sin estatus capturado: con visitas cargadas o fecha pasada = Realizado; si no, Planeado
  function tripEstatus(t?: Partial<Viaje>) {
    if (!t) return "Planeado";
    if (t.estatus) return t.estatus;
    if (t.nombre && rows.some(r => r.viaje === t.nombre)) return "Realizado";
    const f = pd(t.fechaFin || t.fechaInicio);
    return f && f < today() ? "Realizado" : "Planeado";
  }
  function allTripNames() {
    const s = new Set(trips.map(t => t.nombre));
    rows.forEach(r => r.viaje && s.add(r.viaje));
    const order = new Map(trips.map(t => [t.nombre, t.fechaInicio || t.mes || ""]));
    return [...s].sort((a, b) => (order.get(b) || "").localeCompare(order.get(a) || "") || a.localeCompare(b));
  }
  // viajes para elegir en el tablero: los que ya tienen visitas
  const conVisitas = allTripNames().filter(n => rows.some(r => r.viaje === n));
  const nombresFoco = conVisitas.length ? conVisitas : allTripNames();

  const asesorInfo = (n?: string) => {
    const x = sinAcentos(n);
    return cfg.asesores.find(a => (a.alias || []).some(al => x.includes(al)) || (a.exacto || []).includes(x)) || null;
  };

  // un cliente = un renglón: se agrupan los registros del mismo cliente (nombre y/o teléfono)
  let cacheGrupos: Map<string, Fila[]> | null = null;
  function grupos() {
    if (cacheGrupos) return cacheGrupos;
    const par = new Map<string, string>();
    rows.forEach(r => par.set(r.id, r.id));
    const find = (x: string) => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x)!)!); x = par.get(x)!; } return x; };
    const unir = (a: string, b: string) => { a = find(a); b = find(b); if (a !== b) par.set(b, a); };
    const porTel = new Map<string, string>(), porNom = new Map<string, Fila[]>();
    rows.forEach(r => { const t = telKey(r.tel); if (t) { if (porTel.has(t)) unir(porTel.get(t)!, r.id); else porTel.set(t, r.id); } });
    rows.forEach(r => { const k = cliKey(r.cliente); if (!k) return; (porNom.get(k) || porNom.set(k, []).get(k)!).push(r); });
    // mismo nombre = mismo cliente, salvo que ambos registros tengan teléfonos distintos (homónimos)
    porNom.forEach(l => {
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
        const ta = telKey(l[a].tel), tb = telKey(l[b].tel);
        if (!ta || !tb || ta === tb) unir(l[a].id, l[b].id);
      }
    });
    const map = new Map<string, Fila[]>();
    rows.forEach(r => { const g = find(r.id); (map.get(g) || map.set(g, []).get(g)!).push(r); });
    const byId = new Map<string, Fila[]>();
    map.forEach(l => l.forEach(r => byId.set(r.id, l)));
    return (cacheGrupos = byId);
  }
  const grupoDe = (r: Partial<Fila>): Fila[] => (r.id && grupos().get(r.id)) || [r as Fila];
  const comprasDe = (r: Partial<Fila>) => grupoDe(r).filter(x => x.etapa === "W").sort((a, b) => fechaCompra(b).localeCompare(fechaCompra(a)));

  // teléfonos, correos y nombres de contacto de todos los registros del mismo cliente
  function contactosDe(r: Partial<Fila>) {
    interface C { v: string; src: string }
    const tels = new Map<string, C>(), mails = new Map<string, C>(), noms = new Set<string>();
    const reMail = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
    grupoDe(r).forEach(x => {
      const src = x.viaje || "";
      const mail = (m: string) => { const k = m.toLowerCase(); if (!mails.has(k)) mails.set(k, { v: m, src }); };
      String(x.tel || "").split(/[\/,;|]/).forEach(ch => {
        (ch.match(reMail) || []).forEach(mail);
        const t = ch.replace(reMail, "").trim(), k = telKey(t);
        if (k && !tels.has(k)) tels.set(k, { v: t, src });
      });
      (String(x.notas || "").match(reMail) || []).forEach(mail);
      const c = (x.contacto || "").trim();
      if (c && cliKey(c) !== cliKey(x.cliente)) noms.add(c);
    });
    return { tels: [...tels.values()], mails: [...mails.values()], noms: [...noms] };
  }

  function visitByRef(ref?: string): { d: Diagnostico; v: Visita } | null {
    const [id, n] = String(ref || "").split("#");
    const d = DIAGS.find(x => x.id === id), v = d?.visitas.find(x => String(x.n) === n);
    return d && v ? { d, v } : null;
  }
  const rowForVisit = (d: Diagnostico, v: Visita) =>
    rows.find(r => r.ficha === d.id + "#" + v.n) || rows.find(r => !r.ficha && r.viaje === d.viaje && norm(r.cliente || "") === norm(v.cliente));
  function fichaFor(r: Partial<Fila>) {
    if (r.ficha) { const f = visitByRef(r.ficha); if (f) return f; }
    for (const d of DIAGS) {
      if (d.viaje !== r.viaje) continue;
      const v = d.visitas.find(x => norm(x.cliente) === norm(r.cliente || ""));
      if (v) return { d, v };
    }
    return null;
  }
  function visitToRow(d: Diagnostico, v: Visita): Omit<Fila, "id"> {
    const now = new Date().toISOString();
    return {
      cliente: v.cliente, contacto: v.contacto || "", tel: "", viaje: d.viaje, ciudad: v.ciudad || "", region: d.estado || "", industria: v.industria || "",
      tipo: v.ltvcac === "LTV" ? "Existente" : "Nuevo", equipos: v.equipos || "", asesor: "", fuente: "Por definir", etapa: "1", opciones: 0,
      siguientePaso: v.siguientePaso || "", fechaSiguientePaso: "", monto: v.monto || 0, temperatura: v.temperatura || "", ventana: v.ventana || "",
      presupuesto: v.presupuesto || "", prioridadOct: !!v.prioridadOct, notas: [v.categoria, v.nota].filter(Boolean).join(" — "),
      ficha: d.id + "#" + v.n, creado: now, actualizado: now,
    };
  }

  const tripStats = (nm: string) => statsOf(rows.filter(r => r.viaje === nm));
  const estadoOf = (r: Fila) => (r.region || "").trim() || (tripOf(r.viaje).region || "").trim() || "Sin estado";

  function historico() {
    const real = allTripNames().map(tripRec).filter(t => tripEstatus(t) === "Realizado" && sumG(t.gasto) > 0);
    const conVis = real.filter(t => rows.some(r => r.viaje === t.nombre));
    const g = conVis.reduce((a, t) => a + sumG(t.gasto), 0), v = conVis.reduce((a, t) => a + rows.filter(r => r.viaje === t.nombre).length, 0);
    const pp = real.filter(t => num(t.personas) * tripDias(t) > 0);
    const gp = pp.reduce((a, t) => a + sumG(t.gasto), 0), pdias = pp.reduce((a, t) => a + num(t.personas) * tripDias(t), 0);
    return { viajes: real.length, porVisita: v ? g / v : 0, porPersonaDia: pdias ? gp / pdias : 0 };
  }

  function alertasPlan(months: string[], act: Viaje[], sinMes: Viaje[], H: ReturnType<typeof historico>) {
    const A: Alerta[] = [], add = (lvl: string, t: Viaje | null, titulo: string, detalle: string) => { A.push({ lvl, t, titulo, detalle }); };
    const pend = act.filter(t => ["Planeado", "Confirmado"].includes(tripEstatus(t)));
    pend.forEach(t => {
      const dt = daysTo(t), nm = t.nombre, p = sumG(t.presupuesto), meta = num(t.metaVisitas);
      if (!t.fechaInicio) add(tripMes(t) <= thisMonth() ? "bad" : "warn", t, "Definir fechas", `${nm}: sin fechas no se pueden comprar vuelos ni reservar hospedaje con anticipación.`);
      if (!p) add("warn", t, "Capturar presupuesto estimado", `${nm}: sin estimado no se puede comparar contra el gasto real.`);
      if (!equipoDe(t).length) add("warn", t, "Asignar equipo", `${nm}: define quién viaja para cotizar vuelos y hospedaje.`);
      if (!(meta > 0)) add("info", t, "Definir meta de visitas", `${nm}: la meta permite calcular el costo por visita.`);
      if (!t.vuelosComprados && dt !== null && dt >= 0) {
        if (dt <= 21) add("bad", t, "Comprar vuelos / boletos ya", `${nm}: faltan ${dt} días; en las últimas 3 semanas las tarifas suelen subir.`);
        else if (dt <= 60) add("warn", t, "Buen momento para comprar vuelos", `${nm}: faltan ${dt} días; comprar con 3 a 8 semanas de anticipación suele dar mejores tarifas.`);
      }
      if (!t.hospedajeReservado && dt !== null && dt >= 0 && dt <= 14) add("warn", t, "Reservar hospedaje", `${nm}: faltan ${dt} días.`);
      const pv = meta > 0 && p ? p / meta : 0;
      if (pv && H.porVisita && pv > H.porVisita * 1.3) add("warn", t, "Costo por visita alto", `${nm}: ${fmtMXN(pv)} por visita contra ${fmtMXN(H.porVisita)} de referencia histórica.`);
    });
    act.filter(t => tripEstatus(t) === "Realizado").forEach(t => {
      const e = sumG(t.presupuesto), r = sumG(t.gasto);
      if (!r) add("info", t, "Capturar gasto real", `${t.nombre}: el gasto real alimenta la referencia histórica de costo por visita.`);
      else if (e && r > e * 1.1) add("warn", t, "Gasto arriba del presupuesto", `${t.nombre}: real ${fmtMXN(r)} contra estimado ${fmtMXN(e)} (+${Math.round((r / e - 1) * 100)}%).`);
    });
    months.forEach(m => {
      const ts = pend.filter(t => tripMes(t) === m);
      if (ts.length < 2) return;
      add("good", null, `${ts.length} viajes simultáneos en ${fmtMes(m)}`, `${ts.map(t => t.nombre).join(", ")}. Cotizar vuelos, hospedaje y renta de autos en un solo paquete con la misma agencia ayuda a negociar tarifa; si dos plazas quedan cerca, evaluar compartir auto o ruta.`);
      for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
        if (!overlaps(ts[i], ts[j])) continue;
        const dup = equipoDe(ts[i]).filter(p => equipoDe(ts[j]).some(q => norm(q) === norm(p)));
        if (dup.length) add("bad", ts[i], "Persona asignada a dos viajes a la vez", `${dup.join(", ")}: en ${ts[i].nombre} y en ${ts[j].nombre}.`);
      }
    });
    const vacios = months.filter(m => m >= thisMonth() && !act.some(t => tripMes(t) === m));
    if (vacios.length) add("info", null, "Meses sin giras planeadas", `${vacios.map(fmtMes).join(", ")}: definir plazas con anticipación da tiempo de cotizar y comprar más barato.`);
    sinMes.forEach(t => add("warn", t, "Viaje sin mes", `${t.nombre}: asígnale mes para que entre al planning.`));
    return A.sort((a, b) => ORDEN_ALERTA[a.lvl] - ORDEN_ALERTA[b.lvl]);
  }

  const wonSales = () => rows.filter((r): r is Fila & { mesCierre: string } => r.etapa === "W" && !!r.mesCierre);

  // resumen de un mes: meta, precierre y real por asesor
  function mesMeta(P: Precierre) {
    const metas = P.metas || {}, LL = (P.partidas || []).map(x => ({ ...x, asesor: x.aliado ? x.asesor : (normAdv(x.asesor) || x.asesor) }));
    const L = LL.filter(x => !x.aliado), AL = LL.filter(x => x.aliado);   // los aliados van aparte y no suman a la meta de los asesores
    const ventasMes = wonSales().filter(r => r.mesCierre === P.mes).sort((a, b) => num(b.monto) - num(a.monto));
    const real = advShare(ventasMes);
    const names = unicos(Object.keys(metas).map(normAdv).concat(L.map(x => x.asesor)).concat(Object.keys(real))).filter(Boolean);
    const metaDe = (a: string) => { const k = Object.keys(metas).find(x => normAdv(x) === a); return k ? num(metas[k]) : 0; };
    const suma = (l: typeof L) => l.reduce((s, x) => s + num(x.monto), 0);
    const per = names.map(a => {
      const l = L.filter(x => x.asesor === a);
      return { a, meta: metaDe(a), pre: suma(l), preN: l.length, preV: suma(l.filter(x => x.vendido)), real: (real[a] || { m: 0 }).m, realN: (real[a] || { n: 0 }).n };
    }).sort((x, y) => y.meta - x.meta || y.real - x.real);
    const tot = per.reduce((t, r) => ({ meta: t.meta + r.meta, pre: t.pre + r.pre, preN: t.preN + r.preN, preV: t.preV + r.preV, real: t.real + r.real, realN: t.realN + r.realN }), { meta: 0, pre: 0, preN: 0, preV: 0, real: 0, realN: 0 });
    return { P, L, AL, ventasMes, per, tot, abierto: P.mes >= thisMonth() };
  }

  return {
    rows, trips, cfg, loaded, DIAGS, nombresFoco, ahora: new Date(),
    tripRec, tripOf, tripEstatus, allTripNames, asesorInfo, grupoDe, comprasDe, contactosDe, visitByRef, rowForVisit, fichaFor, visitToRow,
    tripStats, estadoOf, historico, alertasPlan, wonSales, mesMeta,
  };
}
export type Modelo = ReturnType<typeof crearModelo>;
