"use client";
import { ACTIVE, SOURCES, STAGES, TYPES } from "@/lib/constantes";
import { fmtDate, fmtMXN, fmtMXNk, pct, pd, sumMonto, today, unicos } from "@/lib/formato";
import { optOf, status } from "@/lib/modelo";
import { useApp } from "./contexto";
import { Avatar, BarraEtapas, EncSec, ExTag, Kpi, Lista, Pill, PillEstatus, PillEtapa } from "./ui";

export default function Tablero({ oculta }: { oculta: boolean }) {
  const { m, offline, abrirCliente, accion, cargarDiagnostico } = useApp();
  const { rows, loaded } = m, n = rows.length, vacio = loaded && n === 0;
  const active = rows.filter(r => ACTIVE.has(r.etapa));
  const assigned = rows.filter(r => r.asesor).length;
  const optSent = rows.filter(optOf).length;
  const withNext = active.filter(r => { const d = pd(r.fechaSiguientePaso); return r.siguientePaso && d && d >= today(); }).length;
  const won = rows.filter(r => r.etapa === "W"), lost = rows.filter(r => r.etapa === "L");
  const clients = new Set(rows.map(r => (r.cliente || "").trim().toLowerCase()).filter(Boolean)).size;
  const deTipo = (...t: string[]) => rows.filter(r => t.includes(r.tipo || "")).length;

  const sub = offline ? "Sin conexión con el servidor. Los cambios no se guardarán hasta reconectar."
    : loaded ? `${n} registros · ${new Set(rows.map(r => r.viaje).filter(Boolean)).size} viajes · actualizado ${m.ahora.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}`
      : "Conectando con la base de datos…";

  const max = Math.max(1, ...STAGES.map(s => rows.filter(r => r.etapa === s.k).length));

  const advRows = unicos(rows.map(r => r.asesor).filter((a): a is string => !!a)).map(a => {
    const rs = rows.filter(r => r.asesor === a);
    const w = rs.filter(r => r.etapa === "W").length, l = rs.filter(r => r.etapa === "L").length;
    return {
      a, n: rs.length, opt: rs.filter(optOf).length, neg: rs.filter(r => r.etapa === "4").length, w, l, conv: w + l ? w / (w + l) : -1,
      mxn: sumMonto(rs.filter(r => ACTIVE.has(r.etapa))), late: rs.filter(r => status(r)?.lvl === "bad").length,
    };
  }).sort((x, y) => y.w - x.w || y.neg - x.neg || y.mxn - x.mxn);
  const unassigned = rows.filter(r => !r.asesor).length;

  // Agenda: contactos vencidos y los que deben ocurrir en los próximos 14 días.
  const limite = new Date(today().getTime() + 14 * 864e5);
  const agendaPend = rows.filter(r => { const d = pd(r.fechaSiguientePaso); return ACTIVE.has(r.etapa) && d && d <= limite; })
    .sort((a, b) => a.fechaSiguientePaso!.localeCompare(b.fechaSiguientePaso!));
  const agenda = agendaPend.slice(0, 12);

  const alertas = rows.map(r => ({ r, s: status(r)! })).filter(x => x.s && x.s.lvl !== "ok")
    .sort((a, b) => (a.s.lvl === "bad" ? 0 : 1) - (b.s.lvl === "bad" ? 0 : 1));

  return <section id="v-dash" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">Revisión con Dirección</div><h2>Estado del pipeline de Expansión</h2><p id="dash-sub">{sub}</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn primary" onClick={() => abrirCliente()}>+ Agregar cliente</button></div></div>
    <div id="dash-empty" className="empty" hidden={!vacio}>
      <h3>Aún no hay clientes cargados</h3>
      <p>Aquí aparecerán los indicadores de cada viaje: clientes visitados, avance por etapa, conversión por asesor y alertas de seguimiento. Carga los clientes de cada viaje realizado para ver el resultado general y por estado.</p>
      <div className="acts"><button className="btn primary" onClick={() => abrirCliente()}>+ Agregar primer cliente</button><button className="btn" onClick={() => accion("importar")}>Importar CSV</button><button className="btn" onClick={() => cargarDiagnostico(m.DIAGS[0])}>Cargar visitas de la gira Veracruz</button><button className="btn" onClick={() => accion("plantilla")}>Descargar plantilla CSV</button><button className="btn" onClick={() => accion("restaurar")}>Restaurar respaldo</button></div>
    </div>
    <div id="dash-body" hidden={vacio}>
      <div className="kpis" id="kpis">
        <Kpi l="Clientes visitados" v={clients} s={`${n} necesidades registradas`} />
        <Kpi l="Con asesor" v={pct(assigned, n)} s={`${assigned} de ${n}`} />
        <Kpi l="Con opciones enviadas" v={pct(optSent, n)} s={`${optSent} de ${n}`} />
        <Kpi l="Seguimiento vigente" v={pct(withNext, active.length)} s={`${withNext} de ${active.length} activos con paso fechado`} hl />
        <Kpi l="Pipeline activo" v={fmtMXNk(sumMonto(active))} s="MXN estimado, etapas 1–4" />
        <Kpi l="Ganados" v={won.length} s={fmtMXNk(sumMonto(won)) + " MXN"} />
        <Kpi l="Conversión" v={pct(won.length, won.length + lost.length)} s="ganados / cerrados" />
        <Kpi l="Mezcla LTV / CAC" v={pct(deTipo("Existente"), n) + " / " + pct(deTipo("Nuevo", "Potencial"), n)} s="meta Subdirección 50 / 50" />
      </div>
      <div className="grid2" style={{ marginTop: 20 }}>
        <div className="panel"><h3>Embudo por etapa <span className="eyebrow" id="funnel-scope">todos los viajes</span></h3><div className="funnel" id="funnel">{STAGES.map(s => {
          const c = rows.filter(r => r.etapa === s.k).length, cls = s.k === "W" ? "won" : s.k === "L" ? "lost" : s.k === "P" ? "pause" : "";
          return <div className={"frow " + cls} key={s.k}><span className="lbl">{s.n}</span><span className="bar"><i style={{ width: (c / max) * 100 + "%" }} /></span><span className="v num">{c} · {pct(c, n)}</span></div>;
        })}</div></div>
        <ViajeEnFoco />
      </div>
      <EncSec titulo="Conversión por asesor" sub="¿Quién está convirtiendo las oportunidades de Expansión? Base para decidir con quién concentrar el trabajo." />
      <div className="tbl-wrap"><table><thead><tr><th>Asesor</th><th className="r">Asignados</th><th className="r">Con opciones</th><th className="r">En negociación</th><th className="r">Ganados</th><th className="r">Perdidos</th><th className="r">Conversión</th><th className="r">Pipeline activo MXN</th><th className="r">Pasos vencidos</th></tr></thead><tbody id="adv-body">
        {advRows.length ? <>
          {advRows.map(r => <tr key={r.a}><td><span className="advcell"><Avatar n={r.a} /><b>{r.a}</b><ExTag n={r.a} /></span></td><td className="r num">{r.n}</td><td className="r num">{r.opt} <span className="note">{pct(r.opt, r.n)}</span></td><td className="r num">{r.neg}</td><td className="r num">{r.w}</td><td className="r num">{r.l}</td><td className="r num">{r.conv < 0 ? "—" : Math.round(r.conv * 100) + "%"}</td><td className="r num">{fmtMXN(r.mxn)}</td><td className="r"><Pill c={r.late ? "bad" : "ok"}>{r.late}</Pill></td></tr>)}
          {unassigned > 0 && <tr><td><Pill c="bad">Sin asignar</Pill></td><td className="r num">{unassigned}</td><td colSpan={7} className="note">Asignar asesor es el primer paso del seguimiento.</td></tr>}
        </> : <tr><td colSpan={9} className="note">Aún no hay asesores asignados.</td></tr>}
      </tbody></table></div>
      <div className="grid2" style={{ marginTop: 20 }}>
        <div className="panel"><h3>Agenda de seguimiento <span className="eyebrow" id="agenda-count">{agenda.length}{agenda.length < agendaPend.length ? " de " + agendaPend.length : ""} contactos</span></h3><div className="tbl-wrap"><table><thead><tr><th>Cliente</th><th>Asesor</th><th>Etapa</th><th>Siguiente paso</th><th>Fecha objetivo</th></tr></thead><tbody id="agenda-body">
          {agenda.length ? agenda.map(r => {
            const delta = Math.round((pd(r.fechaSiguientePaso)!.getTime() - today().getTime()) / 864e5);
            return <tr className="clickable" key={r.id} onClick={() => abrirCliente(r)}><td><b>{r.cliente}</b><div className="note">{r.ciudad || r.region || r.viaje || ""}</div></td><td>{r.asesor || "—"}<ExTag n={r.asesor} /></td><td><PillEtapa k={r.etapa} /></td><td>{r.siguientePaso || "Sin paso descrito"}</td><td><Pill c={delta < 0 ? "bad" : delta === 0 ? "warn" : "ok"}>{delta < 0 ? `Vencido hace ${Math.abs(delta)} d` : delta === 0 ? "Hoy" : `En ${delta} d`}</Pill><div className="note">{fmtDate(r.fechaSiguientePaso)}</div></td></tr>;
          }) : <tr><td colSpan={5} className="note">No hay contactos vencidos ni programados para los próximos 14 días.</td></tr>}
        </tbody></table></div></div>
        <div className="panel"><h3>Alertas de seguimiento <span className="eyebrow" id="alert-count">{alertas.length} pendientes</span></h3><div className="alerts" id="alerts">
          {alertas.length ? alertas.map(({ r, s }) => <div className={"alert " + s.lvl} key={r.id} tabIndex={0} onClick={() => abrirCliente(r)} onKeyDown={e => { if (e.key === "Enter") abrirCliente(r); }}><div><b>{r.cliente} <span className="note">· {r.viaje || ""}</span></b><span>{s.txt} · {r.asesor || "sin asesor"}</span></div></div>)
            : <p className="note">Sin alertas: todos los clientes activos tienen asesor, siguiente paso vigente y actualización reciente.</p>}
        </div></div>
      </div>
      <EncSec titulo="Mezcla para Plan 2027" sub="Tipo de cliente contra origen del equipo: insumo para Sourcing y para la estrategia de inventario vs. broker." />
      <div className="tbl-wrap"><table><thead><tr id="mix-head"><th>Tipo de cliente</th>{SOURCES.map(s => <th className="r" key={s}>{s}</th>)}<th className="r">Total</th><th className="r">Pipeline MXN</th></tr></thead><tbody id="mix-body">
        {TYPES.concat(["Sin clasificar"]).map(t => {
          const rs = rows.filter(r => (r.tipo || "Sin clasificar") === t);
          if (!rs.length && t === "Sin clasificar") return null;
          return <tr key={t}><td><b>{t}</b></td>{SOURCES.map(s => <td className="r num" key={s}>{rs.filter(r => (r.fuente || "Por definir") === s).length}</td>)}<td className="r num">{rs.length}</td><td className="r num">{fmtMXN(sumMonto(rs.filter(r => ACTIVE.has(r.etapa))))}</td></tr>;
        })}
      </tbody></table></div>
    </div>
  </section>;
}

function ViajeEnFoco() {
  const { m, viajeFoco: t, setViajeFoco, abrirCliente } = useApp();
  const nombres = m.nombresFoco, rs = m.rows.filter(r => r.viaje === t), actives = rs.filter(r => ACTIVE.has(r.etapa));
  return <div className="panel"><h3>Viaje en foco <Lista id="focus-trip" label="Viaje en foco" clase="focus-sel" opciones={nombres.length ? nombres : [{ v: "", l: "Sin viajes" }]} valor={t} onChange={setViajeFoco} /></h3><div id="focus">
    {!t ? <p className="note">Registra un viaje para ver su avance.</p>
      : !rs.length ? <p className="note">Este viaje aún no tiene clientes registrados. Agrégalos desde “+ Agregar cliente”.</p>
        : <>
          <BarraEtapas rs={rs} label="Distribución por etapa" />
          <div className="kpis" style={{ marginTop: 12, gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))" }}>
            <Kpi l="Clientes" v={new Set(rs.map(r => r.cliente)).size} />
            <Kpi l="Opciones enviadas" v={pct(rs.filter(optOf).length, rs.length)} />
            <Kpi l="Al día" v={`${actives.filter(r => status(r)?.lvl === "ok").length}/${actives.length}`} hl />
            <Kpi l="Pipeline" v={fmtMXNk(sumMonto(actives))} />
          </div>
          <div className="tbl-wrap" style={{ marginTop: 12, maxHeight: 240 }}><table><thead><tr><th>Cliente</th><th>Asesor</th><th>Etapa</th><th>Estatus</th></tr></thead><tbody>
            {rs.map(r => <tr className="clickable" key={r.id} onClick={() => abrirCliente(r)}><td>{r.cliente}</td><td>{r.asesor || "—"}<ExTag n={r.asesor} /></td><td><PillEtapa k={r.etapa} /></td><td><PillEstatus r={r} /></td></tr>)}
          </tbody></table></div>
        </>}
  </div></div>;
}
