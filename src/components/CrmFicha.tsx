"use client";
// Sección de la ficha con lo que el CRM tiene del cliente. Se consulta al abrir la ficha; todo es de solo lectura.
import { useCallback, useEffect, useState } from "react";
import { fmtFH, fmtMXN } from "@/lib/formato";
import type { ContactoCRM, DetalleCRM } from "@/lib/crm";
import type { Oportunidad } from "@/lib/tipos";
import { useApp } from "./contexto";
import { pedirCRM } from "./crmApi";
import { Pill } from "./ui";

export const CAMBIO_CRM = "crm-cambio";
const fecha = (iso: string) => (iso ? fmtFH(iso) : "sin fecha");

export default function CrmFicha({ registro }: { registro: Oportunidad }) {
  const app = useApp();
  const [d, setD] = useState<DetalleCRM | null>(null), [error, setError] = useState("");
  const [busca, setBusca] = useState(registro.cliente || ""), [cands, setCands] = useState<ContactoCRM[] | null>(null);
  const [ocupado, setOcupado] = useState(false), [armado, setArmado] = useState(false);
  const ruta = "/registro/" + encodeURIComponent(registro.id);

  const traer = useCallback(() => pedirCRM<DetalleCRM>(ruta).then(x => { setD(x); setError(""); }, e => { if (e instanceof Error) setError(e.message); app.fallo(e); }), [ruta, app]);
  const cargar = useCallback(async () => { setError(""); await traer(); }, [traer]);
  useEffect(() => { void traer(); }, [traer]);

  async function buscar() {
    if (busca.trim().length < 3) return;
    setOcupado(true);
    try { setCands(await pedirCRM<ContactoCRM[]>("/buscar?q=" + encodeURIComponent(busca.trim()))); } catch (e) { app.fallo(e); }
    setOcupado(false);
  }
  async function ligar(contacto: string | null) {
    if (!contacto && !armado) return setArmado(true);
    setOcupado(true);
    try {
      await pedirCRM(ruta, "PUT", { contacto });
      setD(null); setCands(null); setArmado(false);
      await cargar();
      window.dispatchEvent(new Event(CAMBIO_CRM));
      app.toast(contacto ? "Registro ligado al CRM" : "Registro desligado del CRM");
    } catch (e) { app.fallo(e); }
    setOcupado(false);
  }

  const titulo = <h4>CRM · conversaciones y notas <i className="crm-t">HighLevel · solo lectura</i></h4>;
  if (error && !d) return <section className="fsec">{titulo}<p className="note">{error}</p><div><button type="button" className="btn sm" onClick={cargar}>Reintentar</button></div></section>;
  if (!d) return <section className="fsec">{titulo}<p className="note">Consultando el CRM…</p></section>;
  if (!d.configurado) return <section className="fsec">{titulo}<p className="note">El CRM no está conectado.</p></section>;

  if (!d.contacto) return <section className="fsec">{titulo}
    <p className="note">{d.vinculo?.origen === "manual" ? "Este registro se desligó a mano del CRM." : "Este registro no está ligado a un contacto del CRM (no hubo coincidencia por teléfono)."} Búscalo para ligarlo:</p>
    <div className="crm-busca"><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nombre, teléfono o empresa" aria-label="Buscar en el CRM"
      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void buscar(); } }} /><button type="button" className="btn sm" onClick={buscar} disabled={ocupado || busca.trim().length < 3}>Buscar en el CRM</button></div>
    {cands && (cands.length ? <ul className="crm-cands">{cands.map(c => <li key={c.id}><div><b>{c.nombre}</b><div className="note">{[c.telefono, [c.ciudad, c.estado].filter(Boolean).join(", "), c.etiquetas.slice(0, 3).join(" · ")].filter(Boolean).join(" · ")}</div></div>
      <button type="button" className="btn sm" onClick={() => ligar(c.id)} disabled={ocupado}>Ligar</button></li>)}</ul> : <p className="note">Sin resultados en el CRM.</p>)}
  </section>;

  const c = d.contacto, pendientes = d.tareas.filter(t => !t.hecha);
  return <section className="fsec">{titulo}
    <div className="crm-cab">
      <div><b>{c.nombre}</b><div className="note">{[c.telefono, c.correo, [c.ciudad, c.estado].filter(Boolean).join(", "), c.asesor && "Asesor en CRM: " + c.asesor].filter(Boolean).join(" · ")}</div>
        {c.etiquetas.length > 0 && <div className="pills">{c.etiquetas.slice(0, 12).map(t => <Pill key={t} c={t === "expansion" ? "s3" : ""}>{t}</Pill>)}</div>}</div>
      <div className="crm-acc"><a className="btn sm" href={c.url} target="_blank" rel="noopener noreferrer">Abrir en HighLevel ↗</a>
        <button type="button" className="btn sm" onClick={() => ligar(null)} disabled={ocupado}>{armado ? "Confirmar: desligar" : "Desligar"}</button></div>
    </div>
    <p className="note">{d.vinculo?.origen === "manual" ? "Ligado a mano." : "Ligado por teléfono."}</p>

    {d.oportunidades.length > 0 && <div><span className="flab">Oportunidades en el CRM</span><div className="tbl-wrap"><table><thead><tr><th>Pipeline</th><th>Etapa</th><th>Estado</th><th className="r">Monto</th><th>Actualizada</th></tr></thead><tbody>
      {d.oportunidades.map((o, i) => <tr key={i}><td>{o.pipeline || "—"}<div className="note">{o.nombre}</div></td><td>{o.etapa || "—"}</td><td>{({ open: "Abierta", won: "Ganada", lost: "Perdida", abandoned: "Abandonada" } as Record<string, string>)[o.estado] || o.estado}</td><td className="r num">{fmtMXN(o.monto)}</td><td className="note num">{fecha(o.actualizado)}</td></tr>)}
    </tbody></table></div></div>}

    {pendientes.length > 0 && <div><span className="flab">Tareas pendientes</span><ul className="crm-lista">{pendientes.map((t, i) => <li key={i}>{t.titulo}<span className="note"> · {t.fecha || "sin fecha"}</span></li>)}</ul></div>}
    {d.citas.length > 0 && <div><span className="flab">Citas</span><ul className="crm-lista">{d.citas.map((t, i) => <li key={i}>{t.titulo}<span className="note"> · {fecha(t.inicio)}{t.estado ? " · " + t.estado : ""}</span></li>)}</ul></div>}

    <div><span className="flab">Notas del contacto ({d.notas.length})</span>
      {d.notas.length ? <ul className="tline crm-notas">{d.notas.map((n, i) => <li key={i}><div className="tmeta">{n.autor || "CRM"} · {fecha(n.fecha)}</div><div className="crm-texto">{n.texto}</div></li>)}</ul> : <p className="note">Sin notas en el CRM.</p>}</div>

    <div><span className="flab">Conversaciones ({d.conversaciones.length})</span>
      {d.conversaciones.length ? d.conversaciones.map((cv, i) => <details className="crm-conv" key={i} open={i === 0}><summary><b>{cv.canal}</b> <span className="note">· {cv.mensajes.length} mensajes recientes · último {fecha(cv.ultima)}</span></summary>
        <ul className="crm-msgs">{cv.mensajes.map((ms, j) => <li key={j} className={ms.dir || "otro"}><div className="crm-texto">{ms.texto}</div><div className="note">{ms.tipo} · {fecha(ms.fecha)}</div></li>)}</ul></details>)
        : <p className="note">Sin conversaciones en el CRM.</p>}</div>
  </section>;
}
