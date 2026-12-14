// Lo que se comparte entre el servidor y la pantalla sobre el CRM (HighLevel). Solo lectura: la app nunca escribe en el CRM.
import { ACTIVE } from "./constantes";
import { num } from "./formato";
import type { Oportunidad } from "./tipos";

/** Datos ligeros de un contacto del CRM, guardados en la base al sincronizar. */
export interface ResumenCRM {
  contactoId: string;
  nombre: string;
  telefono?: string;
  etiquetas: string[];
  asesorCRM?: string;
  /** etapa de la app que corresponde a la del CRM (pipeline VENTAS) */
  etapaCRM?: string;
  etapaNombre?: string;
  monto?: number;
  tarea?: { titulo: string; fecha?: string };
  ultimaActividad?: string;
  conversaciones: number;
  sinLeer: number;
}
export type OrigenVinculo = "telefono" | "manual" | "sin empate";
export interface VinculoCRM { registro: string; origen: OrigenVinculo; resumen: ResumenCRM | null; sincronizado: string }
export interface EstadoCRM { configurado: boolean; ubicacion: string; vinculos: VinculoCRM[] }

export interface Mensaje { dir: "entrada" | "salida" | ""; fecha: string; texto: string; tipo: string }
export interface DetalleCRM {
  configurado: boolean;
  vinculo: { origen: OrigenVinculo; contactoId: string | null } | null;
  contacto: { id: string; nombre: string; telefono: string; correo: string; etiquetas: string[]; asesor: string; ciudad: string; estado: string; url: string } | null;
  oportunidades: { nombre: string; pipeline: string; etapa: string; monto: number; estado: string; actualizado: string }[];
  tareas: { titulo: string; fecha: string; hecha: boolean }[];
  citas: { titulo: string; inicio: string; estado: string }[];
  notas: { texto: string; fecha: string; autor: string }[];
  conversaciones: { canal: string; ultima: string; mensajes: Mensaje[] }[];
}
export interface ContactoCRM { id: string; nombre: string; telefono: string; ciudad: string; estado: string; etiquetas: string[] }

export const urlContacto = (ubicacion: string, id: string) => `https://app.gohighlevel.com/v2/location/${ubicacion}/contacts/detail/${id}`;

/** Teléfonos de 10 dígitos que hay en el campo "Teléfono / correo" (puede traer varios). */
export const telefonosDe = (tel?: string) =>
  [...new Set(String(tel || "").split(/[,;/|]|\sy\s|\so\s/).map(p => p.replace(/\D/g, "")).filter(d => d.length >= 10).map(d => d.slice(-10)))];

const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
/** Etapa de la app según la etapa y el estado de la oportunidad en el pipeline VENTAS del CRM. */
export function etapaDesdeCRM(nombre: string, estado?: string): string | null {
  if (estado === "won") return "W";
  if (estado === "lost") return "L";
  if (estado === "abandoned") return "P";
  const n = plano(nombre);
  if (/no oportunidad/.test(n)) return "L";
  if (/no responde|dejo de responder|reactivacion/.test(n)) return "P";
  if (/^(leads?|3x3)/.test(n)) return "1";
  if (/seguimiento/.test(n)) return "3";
  if (/negociacion|reserva/.test(n)) return "4";
  if (/venta|entregado|kingdom/.test(n)) return "W";
  return null;
}

export type CampoCRM = "etapa" | "asesor" | "monto" | "siguientePaso" | "fechaSiguientePaso";
export interface Diferencia { r: Oportunidad; campo: CampoCRM; actual: string | number; crm: string | number }

/**
 * Qué cambiaría si se aplica el CRM. Si varios registros apuntan al mismo contacto, el CRM solo se compara con uno:
 * el abierto más reciente (o el más reciente si ninguno está abierto), para no reescribir compras pasadas.
 */
export function diferencias(rows: Oportunidad[], vinculos: Map<string, VinculoCRM>, asesorDe: (n?: string) => string | null): Diferencia[] {
  const porContacto = new Map<string, Oportunidad[]>();
  for (const r of rows) {
    const c = vinculos.get(r.id)?.resumen?.contactoId;
    if (c) porContacto.set(c, [...(porContacto.get(c) || []), r]);
  }
  const reciente = (a: Oportunidad, b: Oportunidad) => String(b.actualizado || "").localeCompare(String(a.actualizado || ""));
  const out: Diferencia[] = [];
  for (const regs of porContacto.values()) {
    const abiertos = regs.filter(r => ACTIVE.has(r.etapa)).sort(reciente);
    const r = abiertos[0] || [...regs].sort(reciente)[0];
    const s = vinculos.get(r.id)!.resumen!;
    const asesorCRM = s.asesorCRM ? asesorDe(s.asesorCRM) : null;
    if (asesorCRM && asesorCRM !== asesorDe(r.asesor)) out.push({ r, campo: "asesor", actual: r.asesor || "", crm: asesorCRM });
    let etapa = s.etapaCRM;
    if (etapa === "1" && (asesorCRM || r.asesor)) etapa = "2";
    if (etapa && etapa !== r.etapa) out.push({ r, campo: "etapa", actual: r.etapa, crm: etapa });
    if (s.monto && s.monto > 0 && s.monto !== num(r.monto)) out.push({ r, campo: "monto", actual: num(r.monto), crm: s.monto });
    if (s.tarea?.titulo && s.tarea.titulo !== (r.siguientePaso || "")) out.push({ r, campo: "siguientePaso", actual: r.siguientePaso || "", crm: s.tarea.titulo });
    if (s.tarea?.fecha && s.tarea.fecha !== (r.fechaSiguientePaso || "")) out.push({ r, campo: "fechaSiguientePaso", actual: r.fechaSiguientePaso || "", crm: s.tarea.fecha });
  }
  return out;
}
