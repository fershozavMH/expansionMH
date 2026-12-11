import * as z from "zod";
import { CATS, COLS, CRM_CAMPOS, GASTOS, SOURCES, STAGES, TRIP_EST, TYPES, ZONAS } from "@/lib/constantes";

const MES = "(19|20)\\d{2}-(0[1-9]|1[0-2])", DIA = `${MES}-(0[1-9]|[12]\\d|3[01])`;
const opcional = (patron: string) => z.string().regex(new RegExp(`^(${patron})?$`)).optional();
const mes = opcional(MES), dia = opcional(DIA), periodo = opcional(`${MES}|(19|20)\\d{2}-S[12]`);
const momento = opcional(`${DIA}(T\\d{2}:\\d{2}(:\\d{2}(\\.\\d{1,6})?)?(Z|[+-]\\d{2}:\\d{2})?)?`);
const corto = z.string().max(300).optional(), largo = z.string().max(20_000).optional();
const uno = (valores: string[]) => z.enum(["", ...valores]).optional();
const numero = z.union([z.number().min(-1e12).max(1e12), z.string().regex(/^(-?\d{1,12}(\.\d{1,6})?)?$/)]).optional();
const si = z.boolean().optional();
const montos = (claves: string[]) => z.strictObject(Object.fromEntries(claves.map(k => [k, numero]))).optional();
const gastos = montos(GASTOS.map(([k]) => k)), calculadora = montos(["noches", "dias", "vuelo", "hotel", "viaticos", "auto", "combustible", "otros"]);

// la app original no descarta los campos que no conoce: se guardan, pero solo si son un dato simple
const simple = z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]);

const oportunidad = z.object({
  cliente: z.string().trim().min(1).max(300), etapa: z.enum(STAGES.map(s => s.k)),
  contacto: corto, tel: corto, viaje: corto, ciudad: corto, region: corto, industria: corto, asesor: corto, embajador: corto, temperatura: corto, motivoPerdida: corto,
  equipos: largo, siguientePaso: largo, ventana: largo, presupuesto: largo, notas: largo,
  tipo: uno(TYPES), fuente: uno(SOURCES), zona: uno(ZONAS), categoria: uno(CATS),
  opciones: numero, monto: numero, unidades: numero,
  fechaSiguientePaso: z.string().max(40).optional(), // al importar de Excel puede venir en otro formato; la app la muestra como "sin fecha"
  mesCierre: mes, prioridadMes: mes, ventanaPeriodo: periodo, creado: momento, actualizado: momento, etapaDesde: momento,
  prioridadOct: si, referido: si, reactivado: si,
  ficha: opcional("[\\w-]{1,60}#\\d{1,4}"),
  banderas: z.array(z.string().max(200)).max(50).optional(),
  historial: z.array(z.object({ tipo: corto, origen: corto, autor: corto, fecha: momento, texto: largo }).catchall(simple)).max(5000).optional(),
  crm: z.strictObject(Object.fromEntries(CRM_CAMPOS.map(k => [k, simple.optional()]))).optional(),
}).catchall(simple);
const viaje = z.object({
  nombre: z.string().trim().min(1).max(300),
  region: corto, estatus: uno(TRIP_EST), mes, fechaInicio: dia, fechaFin: dia, equipo: largo, objetivo: largo, notas: largo,
  personas: numero, metaVisitas: numero, presupuesto: gastos, gasto: gastos, calc: calculadora, vuelosComprados: si, hospedajeReservado: si,
}).catchall(simple);

export const esquemas = {
  oportunidades: { nuevo: oportunidad, cambio: oportunidad.partial() },
  viajes: { nuevo: viaje, cambio: viaje.partial() },
} as const;
export type Coleccion = keyof typeof esquemas;
export const esColeccion = (c: string): c is Coleccion => c === "oportunidades" || c === "viajes";
export const esId = (id: string) => /^[\w-]{1,64}$/.test(id);

export const respaldo = z.object({ oportunidades: z.array(oportunidad).max(50_000).default([]), viajes: z.array(viaje).max(50_000).default([]) });
export const credenciales = z.object({ correo: z.string().trim().toLowerCase().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/), clave: z.string().min(1).max(200) });
export const activacion = z.object({ token: z.string().regex(/^[\w-]{20,100}$/), clave: z.string().min(10).max(200) });

/** Mensaje para la persona: qué campo no se aceptó. */
export function queFallo(e: z.ZodError) {
  const campo = e.issues[0]?.path.find(p => typeof p === "string" && !esColeccion(p)) as string | undefined;
  return campo ? `No se guardó: revisa el campo “${COLS.find(([k]) => k === campo)?.[1] || campo}”.` : "No se guardó: los datos no tienen el formato esperado.";
}

const MAX_NIVELES = 6, MAX_CAMPOS = 100, MAX_NOMBRE = 60;
const PROHIBIDOS = new Set(["__proto__", "constructor", "prototype"]);
/** Revisa cualquier JSON que llegue, antes de mirar sus campos; devuelve undefined si está malformado. Quita los caracteres de control invisibles y el Unicode roto, que la base no acepta. */
export function limpiar(v: unknown, nivel = 0): unknown {
  if (typeof v === "string") return Buffer.from(v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ""), "utf8").toString("utf8");
  if (typeof v !== "object" || v === null) return v;
  if (nivel >= MAX_NIVELES) return undefined;
  if (Array.isArray(v)) {
    const l = v.map(x => limpiar(x, nivel + 1));
    return l.includes(undefined) ? undefined : l;
  }
  const pares = Object.entries(v);
  if (pares.length > MAX_CAMPOS || pares.some(([k]) => k.length > MAX_NOMBRE || PROHIBIDOS.has(k))) return undefined;
  const limpios = pares.map(([k, x]) => [k, limpiar(x, nivel + 1)] as const);
  return limpios.some(([, x]) => x === undefined) ? undefined : Object.fromEntries(limpios);
}
