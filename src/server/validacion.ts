import * as z from "zod";

const texto = z.string().max(20_000).optional();
const numero = z.union([z.number(), z.string().max(40)]).optional();
const si = z.boolean().optional();
const gastos = z.record(z.string().max(40), z.union([z.number(), z.string().max(40)])).optional();

// los campos que no están en la lista también se guardan: la app original no descarta nada
const oportunidad = z.looseObject({
  cliente: z.string().trim().min(1).max(500), etapa: z.string().max(5),
  contacto: texto, tel: texto, viaje: texto, ciudad: texto, region: texto, industria: texto, tipo: texto, equipos: texto, asesor: texto,
  fuente: texto, opciones: numero, siguientePaso: texto, fechaSiguientePaso: texto, monto: numero, temperatura: texto, ventana: texto,
  ventanaPeriodo: texto, presupuesto: texto, prioridadOct: si, prioridadMes: texto, notas: texto, creado: texto, actualizado: texto, zona: texto,
  categoria: texto, referido: si, reactivado: si, mesCierre: texto, embajador: texto, unidades: numero, motivoPerdida: texto, etapaDesde: texto, ficha: texto,
  banderas: z.array(z.string().max(200)).max(50).optional(),
  historial: z.array(z.looseObject({ tipo: texto, origen: texto, autor: texto, fecha: texto, texto })).max(5000).optional(),
  crm: z.record(z.string(), z.unknown()).optional(),
});
const viaje = z.looseObject({
  nombre: z.string().trim().min(1).max(500),
  region: texto, fechaInicio: texto, fechaFin: texto, mes: texto, estatus: texto, equipo: texto, personas: numero, metaVisitas: numero,
  objetivo: texto, notas: texto, presupuesto: gastos, gasto: gastos, calc: gastos, vuelosComprados: si, hospedajeReservado: si,
});

export const esquemas = {
  oportunidades: { nuevo: oportunidad, cambio: oportunidad.partial() },
  viajes: { nuevo: viaje, cambio: viaje.partial() },
} as const;
export type Coleccion = keyof typeof esquemas;
export const esColeccion = (c: string): c is Coleccion => c === "oportunidades" || c === "viajes";

export const respaldo = z.object({ oportunidades: z.array(oportunidad).max(50_000).default([]), viajes: z.array(viaje).max(50_000).default([]) });
export const credenciales = z.object({ correo: z.string().trim().toLowerCase().min(3).max(200), clave: z.string().min(1).max(200) });
export const activacion = z.object({ token: z.string().min(20).max(100), clave: z.string().min(10).max(200) });
