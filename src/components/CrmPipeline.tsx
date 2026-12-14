"use client";
// El CRM dentro del módulo Pipeline: sincronizar, marcas en la tabla, diferencias por aplicar y contactos con etiqueta "expansion" que faltan.
import { useCallback, useEffect, useMemo, useState } from "react";
import { thisMonth, daysSince, fmtDate, fmtMXN, fmtFH, num } from "@/lib/formato";
import { histDe, porFechaAsc, stageName } from "@/lib/modelo";
import { USUARIO } from "@/lib/constantes";
import { diferencias, type CampoCRM, type ContactoCRM, type Diferencia, type EstadoCRM, type VinculoCRM } from "@/lib/crm";
import type { Movimiento, Oportunidad } from "@/lib/tipos";
import { useApp } from "./contexto";
import { CAMBIO_CRM } from "./CrmFicha";
import { pedirCRM } from "./crmApi";
import { Pill } from "./ui";

export interface CRM { estado: EstadoCRM | null; vinculos: Map<string, VinculoCRM>; difs: Diferencia[]; conDif: Set<string>; recargar: () => Promise<void> }

/** Se carga la primera vez que se abre Pipeline; no llama a HighLevel, solo lee lo guardado. */
export function useCRM(visible: boolean): CRM {
  const { m, fallo } = useApp();
  const [estado, setEstado] = useState<EstadoCRM | null>(null);
  const recargar = useCallback(async () => { try { setEstado(await pedirCRM<EstadoCRM>("")); } catch (e) { fallo(e); } }, [fallo]);
  useEffect(() => {
    if (!visible || estado) return;
    let vivo = true;
    pedirCRM<EstadoCRM>("").then(e => { if (vivo) setEstado(e); }, fallo);
    return () => { vivo = false; };
  }, [visible, estado, fallo]);
  // si en una ficha se liga o desliga un registro, la tabla se actualiza
  useEffect(() => { const f = () => { void recargar(); }; window.addEventListener(CAMBIO_CRM, f); return () => window.removeEventListener(CAMBIO_CRM, f); }, [recargar]);
  const vinculos = useMemo(() => new Map((estado?.vinculos || []).map(v => [v.registro, v])), [estado]);
  const difs = useMemo(() => diferencias(m.rows, vinculos, n => m.asesorInfo(n)?.nombre ?? null), [m, vinculos]);
  const conDif = useMemo(() => new Set(difs.map(d => d.r.id)), [difs]);
  return { estado, vinculos, difs, conDif, recargar };
}

/** Marca del renglón: ligado al CRM, último mensaje y mensajes sin leer. */
export function MarcaCRM({ v }: { v?: VinculoCRM }) {
  const s = v?.resumen;
  if (!s) return null;
  const d = daysSince(s.ultimaActividad);
  return <div className="crm-marca"><span className="src crm" title={`Ligado al contacto “${s.nombre}” del CRM`}>CRM</span>
    {d != null && <span className="note">{d === 0 ? "mensaje hoy" : `último mensaje hace ${d} d`}</span>}{s.sinLeer > 0 && <Pill c="warn">{s.sinLeer} sin leer</Pill>}</div>;
}

const NOMBRE_CAMPO: Record<CampoCRM, string> = { etapa: "Etapa", asesor: "Asesor", monto: "Monto", siguientePaso: "Siguiente paso", fechaSiguientePaso: "Fecha compromiso" };
const valor = (d: Diferencia, x: string | number) =>
  d.campo === "etapa" ? stageName(String(x)) : d.campo === "monto" ? fmtMXN(num(x)) : d.campo === "fechaSiguientePaso" ? (x ? fmtDate(String(x)) + " " + String(x).slice(0, 4) : "sin fecha") : String(x || "—");
const claveDif = (d: Diferencia) => d.r.id + ":" + d.campo;

/** El dato del CRM reemplaza al capturado, el campo queda marcado como CRM y el cambio queda en el historial. */
function parche(r: Oportunidad, ds: Diferencia[]): Partial<Oportunidad> {
  const now = new Date().toISOString(), h = histDe(r), crm = { ...(r.crm || {}) } as Record<string, unknown>, p: Record<string, unknown> = {};
  const mov = (tipo: string, texto: string): Movimiento => ({ tipo, origen: "CRM", autor: USUARIO, fecha: now, texto });
  for (const d of ds) {
    p[d.campo] = d.crm; crm[d.campo] = d.crm;
    const tipo = d.campo === "etapa" ? "estatus" : d.campo === "asesor" ? "asesor" : d.campo === "fechaSiguientePaso" ? "fecha" : "comentario";
    h.push(mov(tipo, `${NOMBRE_CAMPO[d.campo]}: ${valor(d, d.actual)} → ${valor(d, d.crm)}`));
    if (d.campo === "etapa") { p.etapaDesde = now; if (d.crm === "W" && !r.mesCierre) p.mesCierre = thisMonth(); }
  }
  return { ...p, crm, historial: porFechaAsc(h), actualizado: now } as Partial<Oportunidad>;
}

export function BarraCRM({ crm }: { crm: CRM }) {
  const app = useApp();
  const { estado, difs, vinculos, recargar } = crm;
  const [avance, setAvance] = useState(""), [panel, setPanel] = useState<"" | "dif" | "exp">("");
  const [marcadas, setMarcadas] = useState<Set<string> | null>(null), [aplicando, setAplicando] = useState(false);
  const [expansion, setExpansion] = useState<ContactoCRM[] | null>(null);

  if (!estado) return null;
  if (!estado.configurado) return <div className="crm-bar"><span className="src crm">CRM</span><span className="note">El CRM no está conectado: falta la llave de HighLevel en las variables del servidor.</span></div>;

  const ligados = [...vinculos.values()].filter(v => v.resumen).length;
  const ultima = estado.vinculos.reduce((a, v) => (v.sincronizado > a ? v.sincronizado : a), "");
  const sel = marcadas ?? new Set<string>(); // nada marcado de inicio: se elige qué aplicar

  async function sincronizar() {
    if (avance) return;
    try {
      let desde: number | null = 0, n = 0;
      while (desde != null) {
        setAvance(`Sincronizando ${n} de ${app.m.rows.length}…`);
        const r: { procesados: number; total: number; siguiente: number | null } = await pedirCRM("/sincronizar", "POST", { desde });
        n += r.procesados; desde = r.siguiente;
      }
      await recargar();
      setMarcadas(null);
      app.toast("CRM sincronizado");
    } catch (e) { app.fallo(e); }
    setAvance("");
  }

  async function aplicar() {
    const elegidas = difs.filter(d => sel.has(claveDif(d)));
    if (!elegidas.length || aplicando) return;
    setAplicando(true);
    const porRegistro = new Map<string, Diferencia[]>();
    elegidas.forEach(d => porRegistro.set(d.r.id, [...(porRegistro.get(d.r.id) || []), d]));
    try {
      await app.actualizar([...porRegistro.values()].map(ds => ({ col: "oportunidades" as const, id: ds[0].r.id, datos: parche(ds[0].r, ds) })));
      app.toast(`${elegidas.length} ${elegidas.length === 1 ? "dato actualizado" : "datos actualizados"} desde el CRM`);
      setMarcadas(null);
    } catch (e) { app.fallo(e); }
    setAplicando(false);
  }

  async function verExpansion() {
    setPanel(panel === "exp" ? "" : "exp");
    if (expansion) return;
    try { setExpansion(await pedirCRM<ContactoCRM[]>("/expansion")); } catch (e) { app.fallo(e); }
  }

  const ligadosIds = new Set([...vinculos.values()].map(v => v.resumen?.contactoId).filter(Boolean));
  const faltan = (expansion || []).filter(c => !ligadosIds.has(c.id));
  const marcar = (k: string, si: boolean) => { const s = new Set(sel); if (si) s.add(k); else s.delete(k); setMarcadas(s); };

  return <>
    <div className="crm-bar">
      <span className="src crm">CRM</span>
      <span className="note">{ligados} de {app.m.rows.length} registros ligados a HighLevel{ultima ? ` · sincronizado ${fmtFH(ultima)}` : " · aún sin sincronizar"}</span>
      <span className="crm-acc">
        <button type="button" className="btn sm" onClick={sincronizar} disabled={!!avance}>{avance || "Sincronizar CRM"}</button>
        <button type="button" className={"btn sm" + (panel === "dif" ? " on" : "")} onClick={() => setPanel(panel === "dif" ? "" : "dif")}>Diferencias con el CRM ({difs.length})</button>
        <button type="button" className={"btn sm" + (panel === "exp" ? " on" : "")} onClick={verExpansion}>Etiqueta “expansion” sin registro{expansion ? ` (${faltan.length})` : ""}</button>
      </span>
    </div>

    {panel === "dif" && <div className="panel crm-panel">
      <h3>Diferencias con el CRM</h3>
      <p className="note">Lo que dice el CRM y no coincide con el pipeline. Al aplicar, el dato del CRM reemplaza al capturado, el campo queda bloqueado con la marca <span className="src crm">CRM</span> y tu captura queda en el historial. Nada se escribe en HighLevel.</p>
      {difs.length ? <>
        <div className="tbl-wrap" style={{ maxHeight: "45vh" }}><table><thead><tr><th><input type="checkbox" aria-label="Seleccionar todas" checked={sel.size === difs.length} onChange={e => setMarcadas(new Set(e.target.checked ? difs.map(claveDif) : []))} /></th><th>Cliente</th><th>Campo</th><th>En el pipeline</th><th>En el CRM</th></tr></thead><tbody>
          {difs.map(d => { const k = claveDif(d); return <tr key={k}><td><input type="checkbox" aria-label={`Aplicar ${NOMBRE_CAMPO[d.campo]} de ${d.r.cliente}`} checked={sel.has(k)} onChange={e => marcar(k, e.target.checked)} /></td>
            <td><button type="button" className="lnk" onClick={() => app.abrirCliente(d.r)}>{d.r.cliente}</button><div className="note">{d.r.viaje || ""}</div></td><td>{NOMBRE_CAMPO[d.campo]}</td>
            <td className="note">{valor(d, d.actual)}</td><td><b>{valor(d, d.crm)}</b>{d.campo === "etapa" && vinculos.get(d.r.id)?.resumen?.etapaNombre && <div className="note">{vinculos.get(d.r.id)!.resumen!.etapaNombre} en VENTAS</div>}</td></tr>; })}
        </tbody></table></div>
        <div className="crm-acc"><span className="note">{sel.size} de {difs.length} seleccionadas</span><button type="button" className="btn primary sm" onClick={aplicar} disabled={!sel.size || aplicando}>{aplicando ? "Aplicando…" : "Aplicar seleccionadas"}</button></div>
      </> : <p className="note">{ligados ? "El pipeline y el CRM coinciden." : "Sincroniza el CRM para comparar."}</p>}
    </div>}

    {panel === "exp" && <div className="panel crm-panel">
      <h3>En el CRM con la etiqueta “expansion”, sin registro en el pipeline</h3>
      {!expansion ? <p className="note">Consultando el CRM…</p> : faltan.length ? <div className="tbl-wrap" style={{ maxHeight: "45vh" }}><table><thead><tr><th>Contacto</th><th>Teléfono</th><th>Ciudad / estado</th><th></th></tr></thead><tbody>
        {faltan.map(c => <tr key={c.id}><td><b>{c.nombre}</b><div className="note">{c.etiquetas.filter(t => t !== "expansion").slice(0, 4).join(" · ")}</div></td><td className="num">{c.telefono || "—"}</td><td>{[c.ciudad, c.estado].filter(Boolean).join(", ") || "—"}</td>
          <td className="r"><button type="button" className="btn sm" onClick={() => app.abrirCliente(null, { cliente: c.nombre, contacto: c.nombre, tel: c.telefono, ciudad: c.ciudad, region: c.estado, etapa: "1", tipo: "Nuevo", fuente: "Por definir", viaje: app.viajeFoco })}>Agregar al pipeline</button></td></tr>)}
      </tbody></table></div> : <p className="note">Todos los contactos con la etiqueta “expansion” ya están en el pipeline.</p>}
      {expansion && faltan.length > 0 && <p className="note">Al guardarlo queda en el pipeline; la siguiente sincronización lo liga al CRM por su teléfono.</p>}
    </div>}
  </>;
}
