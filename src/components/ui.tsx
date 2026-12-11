"use client";
import { useState, type ReactNode } from "react";
import { STAGES, STAGE_COLORS } from "@/lib/constantes";
import { fmtMXN, lvlP, sgnMXN } from "@/lib/formato";
import { gruposEquipo, stageCls, stageName, status } from "@/lib/modelo";
import type { Oportunidad, Viaje } from "@/lib/tipos";
import { useApp } from "./contexto";

export function Kpi({ l, v, s, hl, color, children }: { l: ReactNode; v: ReactNode; s?: ReactNode; hl?: boolean; color?: string; children?: ReactNode }) {
  return <div className={"kpi" + (hl ? " hl" : "")}><span className="eyebrow">{l}</span><b style={color ? { color } : undefined}>{v}</b>{s !== undefined && <small>{s}</small>}{children}</div>;
}

export function Pill({ c, children }: { c?: string; children: ReactNode }) {
  return <span className={"pill" + (c ? " " + c : "")}>{children}</span>;
}
export const PillEtapa = ({ k }: { k?: string }) => <Pill c={stageCls(k)}>{stageName(k)}</Pill>;
export const PillAlertas = ({ n }: { n: number }) => (n ? <Pill c="bad">{n}</Pill> : <Pill c="ok">0</Pill>);
export const PillTemp = ({ t }: { t: string }) => <Pill c={t === "Caliente" ? "warn" : t === "Postventa" ? "bad" : ""}>{t}</Pill>;

export function EncSec({ titulo, sub, children }: { titulo: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return <div className="sec-h"><div><h2>{titulo}</h2>{sub !== undefined && <p>{sub}</p>}</div>{children}</div>;
}

export function Avatar({ n }: { n?: string }) {
  const { m } = useApp();
  const [rota, setRota] = useState(false);
  const a = m.asesorInfo(n), nm = a ? a.nombre : String(n || "?");
  const ini = nm.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  return <span className="avatar" title={nm}>{a?.foto && !rota
    // eslint-disable-next-line @next/next/no-img-element -- fotos pequeñas protegidas por la sesión
    ? <img src={`/img/asesores/${encodeURI(a.foto)}`} alt="" onError={() => setRota(true)} /> : ini}</span>;
}

// la "marca" acompaña al nombre en pantalla, más pequeña (David Olivas · Xpansión)
function Marca({ t }: { t: string }) {
  return /^x/i.test(t) ? <span className="xp-nom xp-sm"><span className="xp-x">{t[0]}</span>{t.slice(1)}</span> : <span className="xp-sm">{t}</span>;
}
export function Nombre({ n }: { n: string }) {
  const { m } = useApp();
  const a = m.asesorInfo(n);
  return a?.marca ? <span className="nom-m">{a.nombre} <Marca t={a.marca} /></span> : <>{n}</>;
}
export function ExTag({ n }: { n?: string }) {
  const { m } = useApp();
  const a = m.asesorInfo(n);
  if (!a || a.activo !== false) return null;
  return <span className="ex" title={a.etiqueta === "líder de sourcing" ? "No lleva clientes propios" : "Ya no labora en la empresa"}>{a.etiqueta || "ex asesor"}</span>;
}
export const CeldaAsesor = ({ a }: { a: string }) => <span className="advcell"><Avatar n={a} /><b>{a}</b><ExTag n={a} /></span>;

export function Equipo({ t }: { t: Viaje }) {
  const gs = gruposEquipo(t);
  const persona = (n: string, i: number) => <span className="tm" key={i}><Avatar n={n} /><Nombre n={n} /></span>;
  return <>{gs.length > 1
    ? gs.map((g, i) => <span className="tgrp" key={i}><span className="tg-l">Grupo {i + 1}</span>{g.map(persona)}</span>)
    : gs.flat().map(persona)}</>;
}

export function Tabla({ head, children, vacio, clase }: { head: [string, 1?][]; children?: ReactNode; vacio?: ReactNode; clase?: string }) {
  const hay = Array.isArray(children) ? children.flat().some(Boolean) : !!children;
  return <div className="tbl-wrap"><table className={clase}><thead><tr>{head.map(([h, r], i) => <th key={i} className={r ? "r" : undefined}>{h}</th>)}</tr></thead>
    <tbody>{hay ? children : <tr><td colSpan={head.length} className="note">{vacio}</td></tr>}</tbody></table></div>;
}

export function Prog({ p, c }: { p: number; c?: string }) {
  return <div className={"prog " + (c || "")}><i style={{ width: Math.min(100, Math.round(p * 100)) + "%" }} /></div>;
}

export function BarraEtapas({ rs, label }: { rs: Oportunidad[]; label?: string }) {
  return <div className="stack" aria-label={label}>{STAGES.map(s => {
    const c = rs.filter(r => r.etapa === s.k).length;
    return c ? <i key={s.k} title={`${s.n}: ${c}`} style={{ width: (c / rs.length) * 100 + "%", background: STAGE_COLORS[s.k] }} /> : null;
  })}</div>;
}

export function BarraLtvCac({ label, sub, l, c, ancha }: { label: string; sub: string; l: number; c: number; ancha?: boolean }) {
  const t = l + c;
  if (!t) return null;
  const pl = (l / t) * 100;
  return <div className={"split" + (ancha ? " wide" : "")}><span className="lbl"><b>{label}</b>{sub}</span><span className="track">
    <i className="ltv" style={{ width: pl + "%" }}>{pl >= 8 ? Math.round(pl) + "%" : ""}</i>
    <i className="cac" style={{ width: 100 - pl + "%" }}>{100 - pl >= 8 ? Math.round(100 - pl) + "%" : ""}</i>
    <span className="meta50" title="Meta 50%" /></span></div>;
}
export const LeyendaLtvCac = () => <div className="legend">
  <span><i style={{ background: "var(--ltv)" }} />LTV — cliente existente / recompra</span>
  <span><i style={{ background: "var(--cac)" }} />CAC — cliente nuevo / lead</span></div>;
export const InsigniaLtv = ({ t }: { t: string }) => <span className={"badge " + (t === "LTV" ? "ltv" : "cac")}>{t}</span>;

/** Botones con los clientes de una lista; con "viaje" agrega de qué gira vienen. */
export function RefsFilas({ list, viaje }: { list: Oportunidad[]; viaje?: boolean }) {
  const { abrirCliente } = useApp();
  if (!list.length) return null;
  return <div className="refs">{list.map(r => <button type="button" className="ref" key={r.id} title={viaje ? r.viaje || "" : undefined} onClick={() => abrirCliente(r)}>
    {r.cliente}{viaje && <> <span className="note">· {(r.viaje || "").split(" · ")[0]}</span></>}</button>)}</div>;
}

export function PillEstatus({ r, soloAlertas }: { r: Oportunidad; soloAlertas?: boolean }) {
  const s = status(r);
  return s && !(soloAlertas && s.lvl === "ok") ? <Pill c={s.lvl}>{s.txt}</Pill> : null;
}

export const CeldaDif = ({ d }: { d: number }) => <td className={"r num " + (d < 0 ? "neg" : d > 0 ? "pos" : "")}>{sgnMXN(Math.round(d))}</td>;
export const CeldaPct = ({ a, b }: { a: number; b: number }) =>
  b ? <td className="r"><Pill c={lvlP(a / b)}>{Math.round((a / b) * 100)}%</Pill></td> : <td className="r">—</td>;
export const Dinero = ({ n, b }: { n: number; b?: boolean }) => <td className="r num">{b ? <b>{fmtMXN(n)}</b> : fmtMXN(n)}</td>;

export interface Opc { v: string; l: string }
/** Lista con valor controlado: si el valor ya no existe entre las opciones, queda en la primera. */
export function Lista({ id, label, opciones, valor, onChange, clase, children }: { id: string; label: string; opciones: (string | Opc)[]; valor: string; onChange: (v: string) => void; clase?: string; children?: ReactNode }) {
  return <select id={id} aria-label={label} className={clase} value={valor} onChange={e => onChange(e.target.value)}>{children}
    {opciones.map(o => typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.v} value={o.v}>{o.l}</option>)}</select>;
}
