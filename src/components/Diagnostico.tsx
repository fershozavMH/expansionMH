"use client";
import { Fragment, useState, type ReactNode } from "react";
import { ALL } from "@/lib/constantes";
import { fmtDY, fmtMes, fmtMXN, fmtMXNk, num, pct, plural as pl, sumMonto, topCount, unicos } from "@/lib/formato";
import {
  alertasDe, demandaDe, isCac, isLtv, ordenPrio, optOf, pasosSugeridos, prioSrc, resumenAuto, riesgosDe, senalesDe, statsOf, tripRange,
  type Hallazgo, type Paso, type Stats,
} from "@/lib/modelo";
import type { Diagnostico as Diag, Oportunidad } from "@/lib/tipos";
import { useApp } from "./contexto";
import { BarraLtvCac, EncSec, InsigniaLtv, Kpi, LeyendaLtvCac, Lista, Pill, PillAlertas, PillEstatus, PillEtapa, PillTemp, RefsFilas } from "./ui";

const FONDO_SEL = { background: "var(--surface-2)" };

/** Ir a un viaje desde una tabla o botón: cambia el selector y sube al inicio. */
function useIrAViaje() {
  const { setDiagSel } = useApp();
  return (n: string) => { setDiagSel(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
}

export default function Diagnostico({ oculta }: { oculta: boolean }) {
  const { m, diagSel, setDiagSel, cargarDiagnostico } = useApp();
  const [desde, setDesde] = useState(""), [hasta, setHasta] = useState("");
  // el diagnóstico solo considera viajes realizados o con visitas cargadas (los planeados viven en Planeación)
  const names = m.allTripNames().filter(n => m.rows.some(r => r.viaje === n) || m.tripEstatus(m.tripRec(n)) === "Realizado");
  m.DIAGS.forEach(d => { if (!names.includes(d.viaje)) names.push(d.viaje); });

  const hay = names.length > 0, sel = names.includes(diagSel) ? diagSel : ALL, general = hay && sel === ALL;
  let titulo = "Diagnóstico de visitas", meta = "", cuerpo: ReactNode, faltan = 0;
  const d = general ? undefined : m.DIAGS.find(x => x.viaje === sel);

  if (!hay) cuerpo = <div className="empty"><h3>Sin viajes</h3><p>Registra un viaje y sus visitas para ver su diagnóstico.</p></div>;
  else if (general) {
    const filtrado = !!(desde || hasta);
    const mesDe = (n: string) => (m.tripOf(n).fechaInicio || "").slice(0, 7);
    // los viajes sin fecha solo entran cuando no hay filtro de periodo
    const lista = names.filter(n => { const x = mesDe(n); return !filtrado || (!!x && (!desde || x >= desde) && (!hasta || x <= hasta)); });
    const periodo = filtrado ? `Periodo ${desde ? fmtMes(desde) : "inicio"} – ${hasta ? fmtMes(hasta) : "hoy"}` : "";
    const ini = lista.map(n => m.tripOf(n).fechaInicio).filter((x): x is string => !!x).sort();
    const fin = lista.map(n => m.tripOf(n).fechaFin || m.tripOf(n).fechaInicio).filter((x): x is string => !!x).sort();
    const rango = ini.length ? `${fmtDY(ini[0])} – ${fmtDY(fin[fin.length - 1])}` : "";
    const sinFecha = lista.filter(n => !m.tripOf(n).fechaInicio), fuera = filtrado ? names.filter(n => !m.tripOf(n).fechaInicio) : [];
    const aviso = (sinFecha.length > 0 || fuera.length > 0) && <p className="callout" style={{ margin: "0 0 16px" }}>
      {sinFecha.length > 0 && <><b>Sin fecha registrada:</b> {sinFecha.join(", ")}<br /></>}{fuera.length > 0 && <><b>Fuera del periodo por no tener fecha:</b> {fuera.join(", ")}<br /></>}Agrega su fecha en la pestaña Viajes (“Editar viaje”) para que entre en la evolución mensual y en los filtros por periodo.</p>;
    titulo = "Diagnóstico general de visitas de Expansión";
    if (filtrado && !lista.length) {
      meta = periodo;
      cuerpo = <>{aviso}<div className="empty"><h3>Sin viajes en este periodo</h3><p>Cambia el rango de meses o deja ambos campos vacíos para ver todos los viajes.</p></div></>;
    } else {
      const s = statsOf(m.rows.filter(r => lista.includes(r.viaje || "")));
      const estados = unicos(s.rs.map(m.estadoOf)).map(e => ({ e, x: statsOf(s.rs.filter(r => m.estadoOf(r) === e)) })).sort((a, b) => b.x.n - a.x.n);
      meta = [periodo, `${lista.length} viajes`, `${estados.length} estados`, rango ? `${rango}${sinFecha.length ? ` (+${sinFecha.length} sin fecha)` : ""}` : "", "Generado con los registros del pipeline"].filter(Boolean).join(" · ");
      cuerpo = s.n ? <>{aviso}<General names={lista} s={s} estados={estados} rango={rango} /></>
        : <div className="empty"><h3>Aún no hay visitas</h3><p>Carga las visitas de cada viaje para generar el diagnóstico general.</p></div>;
    }
  } else {
    const t = m.trips.find(x => x.nombre === sel);
    faltan = d ? d.visitas.filter(v => !m.rowForVisit(d, v)).length : 0;
    titulo = d ? d.titulo : `Diagnóstico de visitas — ${sel}`;
    meta = [t?.region || d?.region, tripRange(t) || tripRange(d) || "Sin fechas registradas", d ? d.autor : "Generado con los registros del pipeline"].filter(Boolean).join(" · ");
    cuerpo = <PorViaje nm={sel} d={d} names={names} />;
  }

  return <section id="v-diag" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">Inteligencia de Expansión · consulta</div><h2 id="dg-title">{titulo}</h2><p id="dg-meta">{meta}</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {hay && <Lista id="dg-sel" label="Diagnóstico" clase="focus-sel" opciones={names} valor={sel} onChange={setDiagSel}><option value={ALL}>General · todos los viajes</option></Lista>}
        <span id="dg-periodo" className="toolbar" style={{ margin: 0 }} hidden={!general}><label className="chk">Desde <input type="month" id="dg-desde" aria-label="Desde (mes)" value={desde} onChange={e => setDesde(e.target.value)} /></label><label className="chk">Hasta <input type="month" id="dg-hasta" aria-label="Hasta (mes)" value={hasta} onChange={e => setHasta(e.target.value)} /></label><button type="button" className="btn sm" id="dg-limpiar" onClick={() => { setDesde(""); setHasta(""); }}>Todo</button></span>
        <button className="btn primary" id="dg-load" hidden={!faltan} onClick={() => cargarDiagnostico(d)}>Cargar {faltan} visita{faltan === 1 ? "" : "s"} al pipeline</button></div></div>
    <div id="dg-body">{cuerpo}</div>
  </section>;
}

/* ---------- piezas comunes ---------- */
const ListaHallazgos = ({ list, clase, vacio, viaje }: { list: Hallazgo[]; clase: string; vacio: string; viaje?: boolean }) =>
  <ul className={"ilist " + clase}>{list.length ? list.map(x => <li key={x.ti}><b>{x.ti} · {x.list.length}</b>{x.de}<RefsFilas list={x.list} viaje={viaje} /></li>) : <li className="note">{vacio}</li>}</ul>;

const Pasos = ({ pasos, vacio, viaje }: { pasos: Paso[]; vacio: string; viaje?: boolean }) => pasos.length
  ? <ul className="ilist warn">{pasos.map(p => <li key={p.titulo}><b>{p.titulo}</b>{p.detalle}<RefsFilas list={p.list} viaje={viaje} /></li>)}</ul>
  : <p className="note">{vacio}</p>;

function TablaAsesores({ s, viajes }: { s: Stats; viajes?: boolean }) {
  const de = (r: Oportunidad) => r.asesor || "Sin asignar";
  return <div className="tbl-wrap"><table><thead><tr><th>Asesor</th>{viajes && <th className="r">Viajes</th>}<th className="r">Registros</th><th className="r">Con opciones</th><th className="r">Ganados</th><th className="r">Alertas</th></tr></thead><tbody>
    {topCount(s.rs.map(de), 50).map(([a]) => {
      const l = s.rs.filter(r => de(r) === a);
      return <tr key={a}><td>{a === "Sin asignar" ? <Pill c="bad">Sin asignar</Pill> : <b>{a}</b>}</td>{viajes && <td className="r num">{new Set(l.map(r => r.viaje)).size}</td>}<td className="r num">{l.length}</td><td className="r num">{l.filter(optOf).length}</td><td className="r num">{l.filter(r => r.etapa === "W").length}</td><td className="r"><PillAlertas n={alertasDe(l)} /></td></tr>;
    })}
  </tbody></table></div>;
}

function TablaViajes({ names, actual, general }: { names: string[]; actual?: string; general?: boolean }) {
  const { m } = useApp(), ir = useIrAViaje();
  return <div className="tbl-wrap"><table><thead><tr><th>Viaje</th><th>Fechas</th><th className="r">Registros</th><th className="r">LTV / CAC / s.c.</th><th className="r">Mezcla LTV</th><th className="r">Con asesor</th><th className="r">Con opciones</th><th className="r">Ganados</th><th className="r">Pipeline activo</th><th className="r">Alertas</th></tr></thead><tbody>
    {names.map(n => {
      const x = m.tripStats(n);
      return <tr className="clickable" key={n} onClick={() => ir(n)} style={n === actual ? FONDO_SEL : undefined}><td><b>{n}</b>{general && m.DIAGS.some(d => d.viaje === n) && <> <Pill c="s3">con diagnóstico detallado</Pill></>}</td><td className="note">{tripRange(m.tripOf(n)) || (general ? "Sin fechas" : "—")}</td><td className="r num">{x.n}</td><CeldasMezcla x={x} /><td className="r num">{pct(x.asesor, x.n)}</td><CeldasResultado x={x} /></tr>;
    })}
  </tbody></table></div>;
}
const CeldasMezcla = ({ x }: { x: Stats }) => <><td className="r num">{x.ltv} / {x.cac} / {x.sc}</td><td className="r num">{pct(x.ltv, x.ltv + x.cac)}</td></>;
const CeldasResultado = ({ x }: { x: Stats }) => <><td className="r num">{pct(x.opt, x.n)}</td><td className="r num">{x.won.length}</td><td className="r num">{fmtMXN(x.pipe)}</td><td className="r"><PillAlertas n={x.alerts} /></td></>;

const Paridad = ({ cls, need, texto }: { cls: number; need: number; texto: string }) => cls > 0 && need > 0
  ? <div className="callout"><b>+{need} LTV</b> {texto}: sobre {cls} registros clasificados, 50/50 equivale a {Math.ceil(cls / 2)} LTV / {Math.floor(cls / 2)} CAC.</div> : null;

const conEquipo = (s: Stats) => s.act.filter(r => (r.equipos || "").trim());

/* ---------- diagnóstico general: todos los viajes del pipeline, por estado y por viaje ---------- */
function General({ names, s, estados, rango }: { names: string[]; s: Stats; estados: { e: string; x: Stats }[]; rango: string }) {
  const { m, abrirCliente } = useApp(), ir = useIrAViaje();
  const dem = demandaDe(s.rs), cls = s.ltv + s.cac;
  const gap = cls ? Math.round(50 - (s.ltv / cls) * 100) : null, need = Math.ceil(cls / 2) - s.ltv;
  const stats = names.map(n => ({ n, x: m.tripStats(n) }));
  const tripsMix = stats.filter(o => o.x.ltv + o.x.cac > 0), mezcla = (o: { x: Stats }) => o.x.ltv / (o.x.ltv + o.x.cac);
  const best = tripsMix.slice().sort((a, b) => mezcla(b) - mezcla(a))[0], worst = tripsMix.slice().sort((a, b) => mezcla(a) - mezcla(b))[0];
  const masAlertas = stats.map(o => ({ n: o.n, a: o.x.alerts })).sort((a, b) => b.a - a.a)[0];
  const inds = topCount(s.rs.map(r => r.industria), 3).map(([k]) => k);
  const conMonto = s.act.filter(r => num(r.monto) > 0).length;
  const pctLtv = (x: Stats) => pct(x.ltv, x.ltv + x.cac);
  const resumen = [
    `${rango ? `Entre ${rango} s` : "S"}e han registrado ${pl(s.n, "oportunidad", "oportunidades")} con ${pl(s.clients, "cliente", "clientes")} en ${pl(names.length, "viaje", "viajes")} de Expansión (${names.join(", ")}), que cubren ${pl(estados.length, "estado", "estados")}: ${estados.map(o => `${o.e} (${o.x.n})`).join(", ")}.`,
    `Mezcla de clientes: LTV (existentes) ${s.ltv}, CAC (nuevos o potenciales) ${s.cac}${s.sc ? `, sin clasificar ${s.sc}` : ""}. Sobre los clasificados, la mezcla es ${pct(s.ltv, cls)} LTV / ${pct(s.cac, cls)} CAC contra la meta 50/50 de la Subdirección.${best && worst && best.n !== worst.n ? ` El viaje con más peso de recompra es ${best.n} (${pctLtv(best.x)} LTV) y el de menor peso, ${worst.n} (${pctLtv(worst.x)}).` : ""}`,
    `Avance: con asesor ${s.asesor} de ${s.n}; con opciones enviadas ${s.opt}; en negociación ${s.neg}; ganados ${s.won.length}${sumMonto(s.won) ? ` (${fmtMXN(sumMonto(s.won))} MXN)` : ""}; perdidos ${s.lost}; en pausa ${s.pause}. Pipeline activo estimado: ${s.pipe ? fmtMXN(s.pipe) : "$0"} MXN (${conMonto} de ${s.act.length} activos con monto capturado).`,
    `${dem.length ? `Lo más pedido en todas las giras: ${dem.slice(0, 4).map(d => `${d.t.toLowerCase()} (${d.list.length})`).join(", ")}. ` : ""}${inds.length ? `Industrias principales: ${inds.join(", ")}.` : ""}${masAlertas?.a ? ` El viaje con más seguimientos pendientes es ${masAlertas.n} (${pl(masAlertas.a, "alerta", "alertas")}).` : ""}`,
  ];
  const src = conEquipo(s).sort((a, b) => ordenPrio(a) - ordenPrio(b) || (a.viaje || "").localeCompare(b.viaje || ""));

  return <>
    <div className="kpis">
      <Kpi l="Viajes" v={names.length} s={`${estados.length} estados`} />
      <Kpi l="Registros" v={s.n} s={`${s.clients} clientes`} />
      <KpisLtvCac s={s} />
      <Kpi hl l="Brecha a meta" v={gap === null ? "—" : gap + " pts"} s="meta 50/50 LTV/CAC" />
      <KpisAvance s={s} />
    </div>
    <div className="grid2" style={{ marginTop: 20 }}>
      <div className="panel"><h3>Resumen general <span className="eyebrow">todos los viajes</span></h3><div className="prose">{resumen.filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div></div>
      <div className="panel"><h3>Radar LTV / CAC por viaje</h3>
        <p className="note" style={{ marginTop: 0 }}>Meta de la Subdirección: 50% clientes de recompra (LTV) y 50% clientes nuevos (CAC). Solo cuentan los registros clasificados.</p>
        <BarraLtvCac ancha label="Total" sub="todos los viajes" l={s.ltv} c={s.cac} />
        {tripsMix.map(o => <BarraLtvCac ancha key={o.n} label={o.n} sub={`${o.x.ltv + o.x.cac} clasificados`} l={o.x.ltv} c={o.x.cac} />)}
        <BarraLtvCac ancha label="Meta" sub="próx. meses" l={50} c={50} />
        <LeyendaLtvCac />
        <Paridad cls={cls} need={need} texto="para llegar a paridad en el total" />
      </div>
    </div>

    <EncSec titulo="Resultados por estado" sub="Agrupado por el estado capturado en cada registro." />
    <div className="tbl-wrap"><table><thead><tr><th>Estado</th><th>Viajes</th><th className="r">Registros</th><th className="r">LTV / CAC / s.c.</th><th className="r">Mezcla LTV</th><th className="r">Con opciones</th><th className="r">Ganados</th><th className="r">Pipeline activo</th><th className="r">Alertas</th></tr></thead><tbody>
      {estados.map(({ e, x }) => <tr key={e}><td><b>{e}</b></td><td className="note">{unicos(x.rs.map(r => r.viaje || "")).join(", ")}</td><td className="r num">{x.n}</td><CeldasMezcla x={x} /><CeldasResultado x={x} /></tr>)}
      <tr style={{ fontWeight: 600 }}><td>Total</td><td></td><td className="r num">{s.n}</td><CeldasMezcla x={s} /><td className="r num">{pct(s.opt, s.n)}</td><td className="r num">{s.won.length}</td><td className="r num">{fmtMXN(s.pipe)}</td><td className="r">{s.alerts}</td></tr>
    </tbody></table></div>

    <EncSec titulo="Resultados por viaje" sub="Clic en un viaje para ver su diagnóstico detallado." />
    <TablaViajes names={names} general />

    <EncSec titulo="Evolución mensual" sub="Viajes agrupados por el mes de su fecha de inicio. Se irá llenando conforme se carguen los viajes de abril en adelante." />
    <Evolucion names={names} />

    <div className="grid2" style={{ marginTop: 20 }}>
      <div className="panel"><h3>Demanda de equipo · todas las giras</h3><ul className="ilist brand">{dem.length ? dem.map(x => <li key={x.t}><b>{x.t} · {x.list.length}</b><RefsFilas list={x.list} viaje /></li>) : <li className="note">Sin equipos registrados.</li>}</ul></div>
      <div className="panel"><h3>Seguimiento por asesor</h3><TablaAsesores s={s} viajes /></div>
      <div className="panel"><h3>Riesgos y barreras detectados</h3><ListaHallazgos list={riesgosDe(s.rs)} clase="bad" vacio="No se detectaron riesgos en las notas." viaje /></div>
      <div className="panel"><h3>Señales</h3><ListaHallazgos list={senalesDe(s)} clase="good" vacio="Sin señales detectadas en las notas." viaje /></div>
    </div>

    <EncSec titulo="Insumos para Sourcing · consolidado" sub="Equipos solicitados por los registros activos de todos los viajes. Prioridad según temperatura: caliente o prioritario = alta, tibio = media, frío = baja." />
    <div className="tbl-wrap" style={{ maxHeight: 520 }}><table><thead><tr><th>Prioridad</th><th>Equipo</th><th>Cliente</th><th>Viaje</th><th>Ventana / presupuesto</th><th>Etapa</th></tr></thead><tbody>
      {src.length ? src.map(r => {
        const [p, c] = prioSrc(r);
        return <tr className="clickable" key={r.id} onClick={() => abrirCliente(r)}><td><Pill c={c}>{p}</Pill></td><td><b>{r.equipos}</b></td><td>{r.cliente}</td><td>{r.viaje || ""}</td><td>{[r.ventana, r.presupuesto].filter(Boolean).join(" · ") || "—"}</td><td><EtapaYAsesor r={r} /></td></tr>;
      }) : <tr><td colSpan={6} className="note">Ningún registro activo tiene equipo solicitado.</td></tr>}
    </tbody></table></div>

    <EncSec titulo="Siguientes pasos sugeridos" sub="Pendientes de todos los viajes, calculados con el estado actual de los registros." />
    <Pasos pasos={pasosSugeridos(s)} vacio="Sin pendientes." viaje />
    {m.DIAGS.length > 0 && <p className="note" style={{ marginTop: 16 }}>Diagnósticos detallados disponibles (minutas, recomendaciones): {m.DIAGS.map((d, i) => <Fragment key={d.id}>{i > 0 && " "}<button type="button" className="ref" onClick={() => ir(d.viaje)}>{d.viaje}</button></Fragment>)}</p>}
  </>;
}

const KpisLtvCac = ({ s }: { s: Stats }) => <>
  <Kpi l="LTV · existentes" v={s.ltv} color="var(--ltv)" s={`${pct(s.ltv, s.ltv + s.cac)} de los clasificados`} />
  <Kpi l="CAC · nuevos" v={s.cac} color="var(--cac)" s={`${pct(s.cac, s.ltv + s.cac)} de los clasificados${s.sc ? ` · ${s.sc} sin clasificar` : ""}`} />
</>;
const KpisAvance = ({ s }: { s: Stats }) => <>
  <Kpi l="Con opciones" v={pct(s.opt, s.n)} s={`${s.opt} de ${s.n}`} />
  <Kpi l="Seguimiento al día" v={`${s.vig}/${s.act.length}`} s="activos sin alertas" />
  <Kpi l="Ganados" v={s.won.length} s={`${fmtMXNk(sumMonto(s.won))} MXN`} />
  <Kpi l="Pipeline activo" v={fmtMXNk(s.pipe)} s="MXN estimado" />
</>;
const EtapaYAsesor = ({ r }: { r?: Oportunidad }) => r
  ? <><PillEtapa k={r.etapa} />{r.asesor && <div className="note">{r.asesor}</div>}</> : <span className="note">No cargada</span>;

function Evolucion({ names }: { names: string[] }) {
  const { m } = useApp(), ir = useIrAViaje();
  const by: Record<string, string[]> = Object.create(null);
  names.forEach(n => { const x = (m.tripOf(n).fechaInicio || "").slice(0, 7); (by[x] = by[x] || []).push(n); });
  const data = Object.keys(by).sort((a, b) => (a || "9999").localeCompare(b || "9999")).map(mes => ({ mes, viajes: by[mes], x: statsOf(m.rows.filter(r => by[mes].includes(r.viaje || ""))) }));
  const max = Math.max(1, ...data.map(d => d.x.n));
  return <div className="tbl-wrap"><table><thead><tr><th>Mes</th><th>Viajes</th><th style={{ minWidth: 140 }}>Registros</th><th className="r">LTV / CAC / s.c.</th><th className="r">Mezcla LTV</th><th className="r">Con opciones</th><th className="r">Ganados</th><th className="r">Pipeline activo</th><th className="r">Alertas</th></tr></thead><tbody>
    {data.map(({ mes, viajes, x }) => <tr key={mes}><td><b>{fmtMes(mes)}</b></td><td className="note">{viajes.map((v, i) => <Fragment key={v}>{i > 0 && " "}<button type="button" className="ref" onClick={() => ir(v)}>{v}</button></Fragment>)}</td><td><div style={{ display: "flex", alignItems: "center", gap: 8 }}><span className="num" style={{ minWidth: "2ch" }}>{x.n}</span><span style={{ flex: "1 1 0%", height: 10, background: "var(--surface-2)", borderRadius: 3, overflow: "hidden" }}><i style={{ display: "block", height: "100%", width: (x.n / max) * 100 + "%", background: "var(--brand)" }} /></span></div></td><CeldasMezcla x={x} /><CeldasResultado x={x} /></tr>)}
  </tbody></table></div>;
}

/* ---------- diagnóstico de un viaje; si tiene diagnóstico curado (d), se agregan sus secciones ---------- */
function RefsVisitas({ d, ns }: { d: Diag; ns?: number[] }) {
  const { abrirVisita } = useApp();
  if (!ns?.length) return null;
  return <div className="refs">{ns.map(n => {
    const v = d.visitas.find(x => x.n === n);
    return v ? <button type="button" className="ref" key={n} title={v.cliente} onClick={() => abrirVisita(`${d.id}#${n}`)}>#{n} {v.cliente}</button> : null;
  })}</div>;
}

function PorViaje({ nm, d, names }: { nm: string; d?: Diag; names: string[] }) {
  const { m, abrirCliente, abrirVisita } = useApp();
  const t = m.trips.find(x => x.nombre === nm), s = m.tripStats(nm), dem = demandaDe(s.rs);
  if (!s.n && !d) return <div className="empty"><h3>Este viaje aún no tiene visitas</h3><p>Agrega clientes con el viaje “{nm}” para generar su diagnóstico.</p></div>;
  const lc = d?.ltvcac, metaL = lc ? lc.metaLtv : 50, cls = s.ltv + s.cac;
  const gap = cls ? Math.round(metaL - (s.ltv / cls) * 100) : null, need = Math.ceil((cls * metaL) / 100) - s.ltv;
  const src = conEquipo(s).sort((a, b) => ordenPrio(a) - ordenPrio(b));
  const radar = <BarraLtvCac label="Pipeline" sub="hoy, en vivo" l={s.ltv} c={s.cac} />;

  return <>
    <div className="kpis">
      <Kpi l="Registros" v={s.n} s={`${s.clients} clientes${d ? ` · ${d.visitas.length} visitas en minutas` : ""}`} />
      <KpisLtvCac s={s} />
      <Kpi hl l="Brecha a meta" v={gap === null ? "—" : gap + " pts"} s={`meta ${metaL}/${100 - metaL} LTV/CAC`} />
      <KpisAvance s={s} />
      {lc?.recompraEstado && <Kpi l="Recompra del estado" v={lc.recompraEstado + "%"} s="dato del diagnóstico" />}
    </div>
    <div className="grid2" style={{ marginTop: 20 }}>
      <div className="panel"><h3>Resumen {d ? "ejecutivo" : "del viaje"} <span className="eyebrow">{d ? "diagnóstico de gira" : "automático"}</span></h3><div className="prose">
        {d && <>{d.resumen.map((p, i) => <p key={i}>{p}</p>)}<p className="note">{d.objetivo || ""}</p><div className="eyebrow" style={{ margin: "12px 0 6px" }}>Situación actual en el pipeline</div></>}
        {resumenAuto(nm, t, s, dem).map((p, i) => <p key={i}>{p}</p>)}</div></div>
      <div className="panel"><h3>Radar LTV / CAC</h3>
        <p className="note" style={{ marginTop: 0 }}>{lc?.meta || "Meta de la Subdirección: 50% clientes de recompra (LTV) y 50% clientes nuevos (CAC)."}</p>
        {lc && <BarraLtvCac label="Gira" sub="según minutas" l={lc.ltv} c={lc.cac} />}
        {cls ? radar : <p className="note">Aún no hay registros clasificados como Existente o Nuevo/Potencial.</p>}
        <BarraLtvCac label="Meta" sub="próx. meses" l={metaL} c={100 - metaL} />
        <LeyendaLtvCac />
        <Paridad cls={cls} need={need} texto="para llegar a paridad" />
        {s.sc > 0 && <p className="note">{s.sc} registro{s.sc === 1 ? "" : "s"} sin clasificar no cuenta{s.sc === 1 ? "" : "n"} en la mezcla.</p>}
      </div>
    </div>

    {d ? <>
      <EncSec titulo={`Las ${d.visitas.length} visitas`} sub="Clic en un renglón para ver la ficha y su registro en el pipeline (o agregarlo si aún no está)." />
      <div className="tbl-wrap"><table><thead><tr><th>#</th><th>Cliente</th><th>Ubicación</th><th>Tipo</th><th>Categoría</th><th>Necesidad de equipo</th><th>Presupuesto</th><th>Ventana</th><th>En pipeline</th></tr></thead><tbody>
        {d.visitas.map(v => <tr className="clickable" key={v.n} onClick={() => abrirVisita(`${d.id}#${v.n}`)}><td className="mono note">{v.n}</td><td><b>{v.cliente}</b>{v.contacto && <div className="note">{v.contacto}</div>}{(v.alertas || []).map(a => <div key={a}><Pill c="warn">{a}</Pill></div>)}</td><td>{v.ciudad}</td><td><InsigniaLtv t={v.ltvcac} /></td><td>{v.categoria}</td><td style={{ minWidth: 220 }}>{v.equipos}</td><td>{v.presupuesto}</td><td>{v.ventana}</td><td><EtapaYAsesor r={m.rowForVisit(d, v)} /></td></tr>)}
      </tbody></table></div>
    </> : <>
      <EncSec titulo={`Las ${s.n} oportunidades`} sub="Clic en un renglón para abrir el registro." />
      <div className="tbl-wrap"><table><thead><tr><th>Cliente</th><th>Ciudad</th><th>Tipo</th><th>Industria</th><th>Equipo solicitado</th><th>Ventana</th><th>Etapa</th><th>Estatus</th></tr></thead><tbody>
        {s.rs.slice().sort((a, b) => (a.cliente || "").localeCompare(b.cliente || "")).map(r => <tr className="clickable" key={r.id} onClick={() => abrirCliente(r)}><td><b>{r.cliente}</b>{r.contacto && r.contacto !== r.cliente && <div className="note">{r.contacto}</div>}{r.temperatura && <div><PillTemp t={r.temperatura} /></div>}</td><td>{r.ciudad || ""}</td><td>{isLtv(r) ? <InsigniaLtv t="LTV" /> : isCac(r) ? <InsigniaLtv t="CAC" /> : <span className="note">Sin clasificar</span>}</td><td>{r.industria || ""}</td><td style={{ minWidth: 200 }}>{r.equipos || "—"}</td><td>{r.ventana || ""}</td><td><EtapaYAsesor r={r} /></td><td><PillEstatus r={r} /></td></tr>)}
      </tbody></table></div>
    </>}

    <EncSec titulo="Insumos para Sourcing" sub={d ? d.criterioSourcing || "" : "Equipos solicitados por los registros activos. Prioridad según temperatura: caliente o prioritario = alta, tibio = media, frío = baja."} />
    <div className="tbl-wrap"><table><thead><tr><th>Prioridad</th><th>Equipo</th><th>{d ? "Especificación" : "Ventana / presupuesto"}</th><th>Cliente</th><th>Etapa</th></tr></thead><tbody>
      {d ? d.sourcing.map((x, i) => {
        const v = d.visitas.find(y => y.n === x.n), p = /urgente/i.test(x.prioridad) ? "bad" : /alta/i.test(x.prioridad) ? "warn" : /media/i.test(x.prioridad) ? "s3" : "";
        return <tr className="clickable" key={i} onClick={() => abrirVisita(`${d.id}#${x.n}`)}><td><Pill c={p}>{x.prioridad}</Pill></td><td><b>{x.equipo}</b></td><td>{x.spec}</td><td>{v ? v.cliente : ""}</td><td>{v && <EtapaYAsesor r={m.rowForVisit(d, v)} />}</td></tr>;
      }) : src.length ? src.map(r => {
        const [p, c] = prioSrc(r);
        return <tr className="clickable" key={r.id} onClick={() => abrirCliente(r)}><td><Pill c={c}>{p}</Pill></td><td><b>{r.equipos}</b></td><td>{[r.ventana, r.presupuesto].filter(Boolean).join(" · ") || "—"}</td><td>{r.cliente}</td><td><EtapaYAsesor r={r} /></td></tr>;
      }) : <tr><td colSpan={5} className="note">Ningún registro activo tiene equipo solicitado.</td></tr>}
    </tbody></table></div>
    {d?.preferencias && <p className="note" style={{ marginTop: 8 }}><b>Preferencia técnica:</b> {d.preferencias}</p>}

    <div className="grid2" style={{ marginTop: 20 }}>
      <div className="panel"><h3>{d ? "Patrones de demanda" : "Demanda de equipo"}</h3><ul className="ilist brand">
        {d ? d.patrones.map((p, i) => <li key={i}>{p.texto}<RefsVisitas d={d} ns={p.n} /></li>) : dem.length ? dem.map(x => <li key={x.t}><b>{x.t} · {x.list.length}</b><RefsFilas list={x.list} /></li>) : <li className="note">Sin equipos registrados.</li>}</ul></div>
      <div className="panel"><h3>Seguimiento por asesor</h3><TablaAsesores s={s} /></div>
      <div className="panel"><h3>{d ? "Barreras y riesgos" : "Riesgos y barreras detectados"}</h3>
        {d ? <ul className="ilist bad">{d.barreras.concat(d.riesgos).map((b, i) => <li key={i}><b>{b.titulo}</b>{b.detalle}<RefsVisitas d={d} ns={b.n} /></li>)}</ul>
          : <ListaHallazgos list={riesgosDe(s.rs)} clase="bad" vacio="No se detectaron riesgos en las notas de este viaje." />}</div>
      <div className="panel"><h3>Señales {d ? "estratégicas" : "del viaje"}</h3>
        {d ? <ul className="ilist good">{d.senales.map((b, i) => <li key={i}><b>{b.titulo}</b>{b.detalle}</li>)}</ul>
          : <ListaHallazgos list={senalesDe(s)} clase="good" vacio="Sin señales detectadas en las notas." />}</div>
    </div>

    {d && <>
      <EncSec titulo="Recomendación estratégica" />
      <ul className="ilist brand">{d.recomendaciones.map((b, i) => <li key={i}><b>{i + 1}. {b.titulo}</b>{b.detalle}</li>)}</ul>
    </>}

    <EncSec titulo="Siguientes pasos sugeridos" sub="Calculados con el estado actual de los registros del viaje." />
    <Pasos pasos={pasosSugeridos(s)} vacio="Sin pendientes: todos los registros tienen asesor, tipo, requerimiento y siguiente paso vigente." />

    <EncSec titulo="Comparativo entre viajes" sub="Clic en un viaje para ver su diagnóstico." />
    <TablaViajes names={names} actual={nm} />
    {d ? <p className="note" style={{ marginTop: 16 }}>Fuentes: {d.fuentes.join(" · ")} · registros del pipeline</p>
      : <p className="note" style={{ marginTop: 16 }}>Fuente: registros del pipeline. Para agregar un diagnóstico de gira curado (resumen, recomendaciones), edita <span className="mono">src/datos/diagnosticos.ts</span>.</p>}
  </>;
}
