// Conexión de solo lectura con HighLevel. La llave vive solo en el servidor (HIGHLEVEL_TOKEN) y nunca se manda al navegador.
import type { ContactoCRM, DetalleCRM, Mensaje, ResumenCRM } from "@/lib/crm";
import { etapaDesdeCRM, urlContacto } from "@/lib/crm";

const BASE = "https://services.leadconnectorhq.com";
const ESPACIO_MS = 120; // HighLevel acepta 100 llamadas cada 10 s; así no se llega al tope
const ubicacion = () => process.env.HIGHLEVEL_LOCATION_ID || "";
export const crmConfigurado = () => !!process.env.HIGHLEVEL_TOKEN && /^[\w-]{6,64}$/.test(ubicacion());
export const ubicacionCRM = () => (crmConfigurado() ? ubicacion() : "");

type J = Record<string, unknown>;
let siguiente = 0;
async function turno() {
  const ahora = Date.now(), espera = Math.max(0, siguiente - ahora);
  siguiente = Math.max(ahora, siguiente) + ESPACIO_MS;
  if (espera) await new Promise(r => setTimeout(r, espera));
}

/** Solo GET y la búsqueda de contactos (que en HighLevel es POST pero no modifica nada). */
async function hl(ruta: string, busqueda?: object, intento = 0): Promise<J | null> {
  await turno();
  const r = await fetch(BASE + ruta, {
    method: busqueda ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.HIGHLEVEL_TOKEN}`, Version: "2021-07-28", Accept: "application/json", ...(busqueda ? { "Content-Type": "application/json" } : {}) },
    body: busqueda ? JSON.stringify(busqueda) : undefined,
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (r.status === 429 && intento < 2) { await new Promise(s => setTimeout(s, 2000 * (intento + 1))); return hl(ruta, busqueda, intento + 1); }
  if (r.status === 404 || r.status === 400 || r.status === 422) return null;
  if (!r.ok) throw new Error(`HighLevel respondió ${r.status} en ${ruta.split("?")[0].replace(/[\w-]{15,}/g, ":id")}`);
  return (await r.json()) as J;
}

const txt = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const lista = <T = J>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{6,64}$/.test(v) ? v : "");
const nombreDe = (c: J) => txt(c.contactName) || [txt(c.firstName), txt(c.lastName)].filter(Boolean).join(" ") || txt(c.name) || txt(c.companyName) || "Sin nombre";
const fechaISO = (v: unknown) => { const d = typeof v === "number" ? new Date(v) : new Date(txt(v)); return isNaN(d.getTime()) ? "" : d.toISOString(); };
/** El cuerpo de los correos llega en HTML: se deja solo el texto. */
const sinHtml = (s: string) => s.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim().slice(0, 4000);

// catálogos que casi no cambian: se guardan una hora en memoria
let catalogo: { hasta: number; usuarios: Map<string, string>; pipelines: Map<string, { nombre: string; etapas: Map<string, string> }> } | null = null;
async function catalogos() {
  if (catalogo && catalogo.hasta > Date.now()) return catalogo;
  const [u, p] = [await hl(`/users/?locationId=${ubicacion()}`), await hl(`/opportunities/pipelines?locationId=${ubicacion()}`)];
  catalogo = {
    hasta: Date.now() + 3_600_000,
    usuarios: new Map(lista(u?.users).map(x => [txt(x.id), txt(x.name) || [txt(x.firstName), txt(x.lastName)].join(" ").trim()])),
    pipelines: new Map(lista(p?.pipelines).map(x => [txt(x.id), { nombre: txt(x.name), etapas: new Map(lista(x.stages).map(s => [txt(s.id), txt(s.name)])) }])),
  };
  return catalogo;
}

/** Busca el contacto por cualquiera de los teléfonos; si la búsqueda exacta falla, acepta la búsqueda libre solo si da un único contacto. */
export async function contactoPorTelefono(tels: string[]): Promise<string | null> {
  for (const d of tels) {
    const x = await hl(`/contacts/search/duplicate?locationId=${ubicacion()}&number=${encodeURIComponent("+52" + d)}`);
    const c = id((x?.contact as J | undefined)?.id);
    if (c) return c;
    const y = await hl("/contacts/search", { locationId: ubicacion(), page: 1, pageLimit: 2, query: d });
    const cs = lista(y?.contacts);
    if (cs.length === 1 && id(cs[0].id)) return id(cs[0].id);
  }
  return null;
}

async function oportunidadesDe(contactoId: string) {
  const { pipelines, usuarios } = await catalogos();
  const o = await hl(`/opportunities/search?location_id=${ubicacion()}&contact_id=${contactoId}&limit=20`);
  return lista(o?.opportunities).map(x => {
    const p = pipelines.get(txt(x.pipelineId));
    return {
      nombre: txt(x.name), pipeline: p?.nombre || "", etapa: p?.etapas.get(txt(x.pipelineStageId)) || "", monto: Number(x.monetaryValue) || 0,
      estado: txt(x.status), actualizado: fechaISO(x.updatedAt), asesor: usuarios.get(txt(x.assignedTo)) || "",
    };
  }).sort((a, b) => b.actualizado.localeCompare(a.actualizado));
}

/** Datos ligeros para la tabla del pipeline y la lista de diferencias. */
export async function resumenDe(contactoId: string): Promise<ResumenCRM | null> {
  const c = (await hl(`/contacts/${contactoId}`))?.contact as J | undefined;
  if (!c) return null;
  const { usuarios } = await catalogos();
  const ops = await oportunidadesDe(contactoId);
  const venta = ops.find(o => /ventas/i.test(o.pipeline));
  const conv = await hl(`/conversations/search?locationId=${ubicacion()}&contactId=${contactoId}&limit=20`);
  const convs = lista(conv?.conversations);
  const tareas = lista((await hl(`/contacts/${contactoId}/tasks`))?.tasks).filter(t => !t.completed && txt(t.title))
    .sort((a, b) => txt(a.dueDate).localeCompare(txt(b.dueDate)));
  const ultima = Math.max(0, ...convs.map(x => Number(x.lastMessageDate) || 0));
  return {
    contactoId, nombre: nombreDe(c), telefono: txt(c.phone), etiquetas: lista<string>(c.tags).map(txt).filter(Boolean).slice(0, 30),
    asesorCRM: venta?.asesor || usuarios.get(txt(c.assignedTo)) || undefined,
    etapaCRM: venta ? etapaDesdeCRM(venta.etapa, venta.estado) || undefined : undefined, etapaNombre: venta?.etapa || undefined,
    monto: venta?.monto || undefined,
    tarea: tareas[0] ? { titulo: txt(tareas[0].title).slice(0, 300), fecha: txt(tareas[0].dueDate).slice(0, 10) || undefined } : undefined,
    ultimaActividad: ultima ? new Date(ultima).toISOString() : undefined,
    conversaciones: convs.length, sinLeer: convs.reduce((a, x) => a + (Number(x.unreadCount) || 0), 0),
  };
}

const CANAL: Record<string, string> = { TYPE_PHONE: "Teléfono", TYPE_SMS: "SMS", TYPE_CUSTOM_SMS: "WhatsApp / SMS", TYPE_WHATSAPP: "WhatsApp", TYPE_EMAIL: "Correo", TYPE_FACEBOOK: "Facebook", TYPE_INSTAGRAM: "Instagram", TYPE_LIVE_CHAT: "Chat del sitio", TYPE_GMB: "Google" };
const tipoMensaje = (t: string) => ({ TYPE_CALL: "Llamada", TYPE_EMAIL: "Correo", TYPE_SMS: "SMS", TYPE_CUSTOM_SMS: "Mensaje", TYPE_WHATSAPP: "WhatsApp", TYPE_ACTIVITY_OPPORTUNITY: "Actividad", TYPE_ACTIVITY_CONTACT: "Actividad", TYPE_INTERNAL_COMMENT: "Comentario interno" } as Record<string, string>)[t] || t.replace(/^TYPE_/, "").replace(/_/g, " ").toLowerCase();

// el detalle se pide al abrir la ficha; se guarda unos minutos para no repetir llamadas
const cacheDetalle = new Map<string, { hasta: number; d: Omit<DetalleCRM, "configurado" | "vinculo"> }>();
export async function detalleDe(contactoId: string): Promise<Omit<DetalleCRM, "configurado" | "vinculo"> | null> {
  const c0 = cacheDetalle.get(contactoId);
  if (c0 && c0.hasta > Date.now()) return c0.d;
  const c = (await hl(`/contacts/${contactoId}`))?.contact as J | undefined;
  if (!c) return null;
  const { usuarios } = await catalogos();
  const oportunidades = (await oportunidadesDe(contactoId)).map(o => ({ nombre: o.nombre, pipeline: o.pipeline, etapa: o.etapa, monto: o.monto, estado: o.estado, actualizado: o.actualizado }));
  const tareas = lista((await hl(`/contacts/${contactoId}/tasks`))?.tasks).map(t => ({ titulo: txt(t.title), fecha: txt(t.dueDate).slice(0, 10), hecha: !!t.completed }))
    .sort((a, b) => Number(a.hecha) - Number(b.hecha) || b.fecha.localeCompare(a.fecha)).slice(0, 20);
  const citas = lista((await hl(`/contacts/${contactoId}/appointments`))?.events).map(e => ({ titulo: txt(e.title) || "Cita", inicio: fechaISO(e.startTime), estado: txt(e.appointmentStatus) }))
    .sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 20);
  const notas = lista((await hl(`/contacts/${contactoId}/notes`))?.notes).map(n => ({ texto: (txt(n.bodyText) || sinHtml(txt(n.body))).slice(0, 4000), fecha: fechaISO(n.dateAdded), autor: usuarios.get(txt(n.userId)) || "" }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 50);
  const convs = lista((await hl(`/conversations/search?locationId=${ubicacion()}&contactId=${contactoId}&limit=5`))?.conversations)
    .sort((a, b) => (Number(b.lastMessageDate) || 0) - (Number(a.lastMessageDate) || 0)).slice(0, 3);
  const conversaciones = [];
  for (const cv of convs) {
    const ms = lista(((await hl(`/conversations/${id(cv.id)}/messages?limit=40`))?.messages as J | undefined)?.messages);
    const mensajes: Mensaje[] = ms.map(m => {
      const tipo = txt(m.messageType), cuerpo = sinHtml(txt(m.body));
      return { dir: m.direction === "inbound" ? "entrada" as const : m.direction === "outbound" ? "salida" as const : "" as const, fecha: fechaISO(m.dateAdded), tipo: tipoMensaje(tipo),
        texto: cuerpo || (tipo === "TYPE_CALL" ? "Llamada" + (txt(m.status) ? ` (${txt(m.status)})` : "") : lista(m.attachments).length ? "Archivo adjunto" : "") };
    }).filter(m => m.texto).sort((a, b) => a.fecha.localeCompare(b.fecha));
    conversaciones.push({ canal: CANAL[txt(cv.type)] || CANAL[txt(cv.lastMessageType)] || "Conversación", ultima: fechaISO(cv.lastMessageDate), mensajes });
  }
  const d = {
    contacto: { id: contactoId, nombre: nombreDe(c), telefono: txt(c.phone), correo: txt(c.email), etiquetas: lista<string>(c.tags).map(txt).filter(Boolean),
      asesor: usuarios.get(txt(c.assignedTo)) || "", ciudad: txt(c.city), estado: txt(c.state), url: urlContacto(ubicacion(), contactoId) },
    oportunidades, tareas, citas, notas, conversaciones,
  };
  if (cacheDetalle.size > 100) cacheDetalle.clear();
  cacheDetalle.set(contactoId, { hasta: Date.now() + 5 * 60_000, d });
  return d;
}

const aContacto = (c: J): ContactoCRM => ({ id: id(c.id), nombre: nombreDe(c), telefono: txt(c.phone), ciudad: txt(c.city), estado: txt(c.state), etiquetas: lista<string>(c.tags).map(txt).filter(Boolean).slice(0, 12) });

/** Candidatos para ligar a mano: búsqueda libre por nombre, teléfono o empresa. */
export async function buscarContactos(texto: string): Promise<ContactoCRM[]> {
  const y = await hl("/contacts/search", { locationId: ubicacion(), page: 1, pageLimit: 8, query: texto });
  return lista(y?.contacts).map(aContacto).filter(c => c.id);
}
export async function existeContacto(contactoId: string) {
  return !!(await hl(`/contacts/${contactoId}`))?.contact;
}

/** Contactos con la etiqueta "expansion" (son pocos; se traen todos en páginas de 100). */
export async function contactosExpansion(): Promise<ContactoCRM[]> {
  const out: ContactoCRM[] = [];
  for (let page = 1; page <= 10; page++) {
    const y = await hl("/contacts/search", { locationId: ubicacion(), page, pageLimit: 100, filters: [{ field: "tags", operator: "contains", value: ["expansion"] }] });
    const cs = lista(y?.contacts);
    out.push(...cs.map(aContacto).filter(c => c.id));
    if (cs.length < 100) break;
  }
  return out;
}
