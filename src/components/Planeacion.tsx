"use client";
import { useState } from "react";
import { EST_CLS, GASTOS, G_COL } from "@/lib/constantes";
import { addMonths, fmtDate, fmtMes, fmtMXN, fmtMXNk, num, pct, thisMonth } from "@/lib/formato";
import { agruparAlertas, daysTo, sumG, tripDias, tripMes } from "@/lib/modelo";
import type { Gastos, Viaje } from "@/lib/tipos";
import { useApp } from "./contexto";
import { EncSec, Equipo, Kpi, Pill } from "./ui";

const Fechas = ({ t }: { t: Viaje }) => t.fechaInicio
  ? <>{fmtDate(t.fechaInicio) + (t.fechaFin ? " – " + fmtDate(t.fechaFin) : "")}</> : <span className="note">fechas por definir</span>;

function BarraGastos({ o }: { o: Gastos }) {
  const tot = sumG(o);
  return tot ? <div className="stack" style={{ height: 8, marginTop: 4 }}>{GASTOS.map(([k, l]) => num(o[k]) ? <i key={k} title={`${l}: ${fmtMXN(num(o[k]))}`} style={{ width: (num(o[k]) / tot) * 100 + "%", background: G_COL[k] }} /> : null)}</div> : null;
}
const Variacion = ({ e, r }: { e: number; r: number }) => e && r
  ? <Pill c={r > e * 1.1 ? "bad" : r < e ? "ok" : ""}>{r >= e ? "+" : "−"}{fmtMXN(Math.abs(r - e))}</Pill> : <>—</>;

export default function Planeacion({ oculta }: { oculta: boolean }) {
  const { m, abrirViaje } = useApp();
  const [mes, setMes] = useState("");
  const ini = mes || thisMonth();
  const months = [0, 1, 2, 3, 4, 5].map(i => addMonths(ini, i));
  const all = m.allTripNames().map(m.tripRec), est_ = m.tripEstatus;
  const sem = all.filter(t => months.includes(tripMes(t))), act = sem.filter(t => est_(t) !== "Cancelado");
  const sinMes = all.filter(t => !tripMes(t) && est_(t) !== "Realizado");
  const suma = (l: Viaje[], f: (t: Viaje) => number) => l.reduce((a, t) => a + f(t), 0);
  const presup = (t: Viaje) => sumG(t.presupuesto), gasto = (t: Viaje) => sumG(t.gasto);
  const est = suma(act, presup), real = suma(act, gasto);
  const both = act.filter(t => presup(t) > 0 && gasto(t) > 0), bE = suma(both, presup), bR = suma(both, gasto);
  const meta = suma(act, t => num(t.metaVisitas)), pers = suma(act, t => num(t.personas));
  const H = m.historico(), A = m.alertasPlan(months, act, sinMes, H);
  const cnt = (k: string) => act.filter(t => est_(t) === k).length;
  const regsOf = (t: Viaje) => m.rows.filter(r => r.viaje === t.nombre).length;
  const sumObj = (l: Viaje[]): Gastos => Object.fromEntries(GASTOS.map(([k]) => [k, suma(l, t => num((t.presupuesto || {})[k]))]));
  const s = (n: number) => (n === 1 ? "" : "s");

  const tarjeta = (t: Viaje) => {
    const e = est_(t), p = presup(t), r = gasto(t), rg = regsOf(t), abrir = () => abrirViaje(t);
    return <div className={"pcard " + e} key={t.nombre} tabIndex={0} role="button" onClick={abrir} onKeyDown={ev => { if (ev.key === "Enter") abrir(); }}><b>{t.nombre}</b><span><Pill c={EST_CLS[e]}>{e}</Pill> <Fechas t={t} /></span>{t.equipo && <span className="team"><Equipo t={t} /></span>}<span className="note">{p ? "Est. " + fmtMXN(p) : "Sin presupuesto"}{r ? " · Real " + fmtMXN(r) : ""}{num(t.metaVisitas) ? ` · meta ${t.metaVisitas} visitas` : ""}{rg ? ` · ${rg} registros` : ""}</span></div>;
  };

  return <section id="v-plan" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">Planeación de giras · gastos operativos de campo</div><h2>Planning semestral</h2><p id="pl-meta">{fmtMes(months[0])} – {fmtMes(months[5])} · {act.length} viaje{s(act.length)} · gastos operativos en MXN</p></div>
      <div className="toolbar" style={{ margin: 0 }}><label className="chk">Inicio del semestre <input type="month" id="pl-ini" aria-label="Mes de inicio del semestre" value={ini} onChange={e => setMes(e.target.value)} /></label><button className="btn primary" id="pl-new" onClick={() => abrirViaje({ estatus: "Planeado", mes: ini })}>+ Planear viaje</button></div></div>
    <div id="pl-body">
      <div className="kpis">
        <Kpi l="Viajes del semestre" v={act.length} s={`${cnt("Planeado")} planeados · ${cnt("Confirmado")} confirmados · ${cnt("Realizado")} realizados`} />
        <Kpi hl l="Presupuesto estimado" v={fmtMXNk(est)} s={`${act.filter(t => presup(t) > 0).length} de ${act.length} viajes con estimado`} />
        <Kpi l="Gasto real" v={fmtMXNk(real)} s={`${act.filter(t => gasto(t) > 0).length} viajes con gasto capturado`} />
        <Kpi l="Variación" v={both.length ? (bR >= bE ? "+" : "−") + fmtMXNk(Math.abs(bR - bE)) : "—"} s={both.length ? `${pct(Math.abs(bR - bE), bE)} ${bR >= bE ? "arriba" : "abajo"} del estimado` : "real contra estimado"} />
        <Kpi l="Personas en campo" v={pers || "—"} s="suma de los equipos" />
        <Kpi l="Meta de visitas" v={meta || "—"} s="en el semestre" />
        <Kpi l="Costo est. por visita" v={meta && est ? fmtMXNk(est / meta) : "—"} s="presupuesto / meta" />
        <Kpi l="Referencia histórica" v={H.porVisita ? fmtMXNk(H.porVisita) : "—"} s={H.porVisita ? `costo real por visita (${H.viajes} viaje${s(H.viajes)})` : "captura el gasto real de viajes pasados"} />
      </div>

      <EncSec titulo="Calendario del semestre" sub="Clic en un viaje para editar fechas, equipo y presupuesto. Los viajes del mismo mes se muestran juntos." />
      <div className="cal">{months.map(mm => {
        const ts = sem.filter(t => tripMes(t) === mm), tot = suma(ts.filter(t => est_(t) !== "Cancelado"), presup);
        return <div className={"mes" + (mm === thisMonth() ? " hoy" : "")} key={mm}><h4><span>{fmtMes(mm)}</span><span className="note num">{tot ? fmtMXNk(tot) : ""}</span></h4>{ts.length ? ts.map(tarjeta) : <span className="note">Sin viajes</span>}<button type="button" className="btn sm" onClick={() => abrirViaje({ estatus: "Planeado", mes: mm })}>+ Planear</button></div>;
      })}</div>

      <div className="grid2" style={{ marginTop: 20 }}>
        <div className="panel"><h3>Organización y ahorro <span className="eyebrow">{A.length} pendiente{s(A.length)}</span></h3>
          <ul className="ilist plan-al">{A.length ? agruparAlertas(A).map((g, i) => "items" in g
            ? <li className={g.lvl} key={i} style={{ cursor: "pointer" }} onClick={() => abrirViaje(m.tripRec(g.t.nombre))}><b>{g.t.nombre}{(daysTo(g.t) ?? -1) >= 0 ? ` · faltan ${daysTo(g.t)} días` : ""}</b><ul className="acc">{g.items.map((x, j) => <li key={j}><b>{x.titulo}</b> — {x.detalle.replace(g.t.nombre + ": ", "")}</li>)}</ul></li>
            : <li className={g.lvl} key={i}><b>{g.titulo}</b>{g.detalle}</li>) : <li className="note">Sin pendientes.</li>}</ul></div>
        <div className="panel"><h3>Presupuesto por mes</h3>
          <div className="tbl-wrap"><table><thead><tr><th>Mes</th><th className="r">Viajes</th><th className="r">Personas</th><th className="r">Meta</th><th style={{ minWidth: 150 }}>Estimado</th><th className="r">Real</th></tr></thead><tbody>
            {months.map(mm => {
              const ts = act.filter(t => tripMes(t) === mm), o = sumObj(ts), e = sumG(o), r = suma(ts, gasto);
              return <tr key={mm}><td><b>{fmtMes(mm)}</b></td><td className="r num">{ts.length}</td><td className="r num">{suma(ts, t => num(t.personas)) || "—"}</td><td className="r num">{suma(ts, t => num(t.metaVisitas)) || "—"}</td><td><span className="num">{e ? fmtMXN(e) : "—"}</span><BarraGastos o={o} /></td><td className="r num">{r ? fmtMXN(r) : "—"}</td></tr>;
            })}
            <tr style={{ fontWeight: 600 }}><td>Semestre</td><td className="r num">{act.length}</td><td className="r num">{pers || "—"}</td><td className="r num">{meta || "—"}</td><td><span className="num">{est ? fmtMXN(est) : "—"}</span><BarraGastos o={sumObj(act)} /></td><td className="r num">{real ? fmtMXN(real) : "—"}</td></tr>
          </tbody></table></div>
          <div className="legend" style={{ marginTop: 8 }}>{GASTOS.map(([k, l]) => <span key={k}><i style={{ background: G_COL[k] }} />{l}</span>)}</div>
          <p className="note">{H.porPersonaDia ? `Referencia histórica: ${fmtMXN(H.porPersonaDia)} por persona por día de campo.` : "Cuando captures el gasto real, personas y fechas de los viajes realizados, aquí aparecerá el costo histórico por persona por día para estimar los siguientes."}</p>
        </div>
      </div>

      <EncSec titulo="Detalle de viajes del semestre" sub="Costo por visita: real (gasto / registros cargados) cuando el viaje ya se hizo; estimado (presupuesto / meta) mientras está planeado." />
      <div className="tbl-wrap"><table><thead><tr><th>Viaje</th><th>Mes / fechas</th><th>Estatus</th><th>Equipo</th><th className="r">Personas</th><th className="r">Días</th><th className="r">Meta</th><th className="r">Registros</th><th className="r">Estimado</th><th className="r">Real</th><th className="r">Variación</th><th className="r">Costo / visita</th><th>Logística</th></tr></thead><tbody>
        {sem.length ? sem.slice().sort((a, b) => (tripMes(a) + (a.fechaInicio || "")).localeCompare(tripMes(b) + (b.fechaInicio || "")) || a.nombre.localeCompare(b.nombre)).map(t => {
          const e = presup(t), r = gasto(t), rg = regsOf(t), st = est_(t);
          return <tr className="clickable" key={t.nombre} onClick={() => abrirViaje(t)}><td><b>{t.nombre}</b>{t.region && <div className="note">{t.region}</div>}</td><td>{fmtMes(tripMes(t))}<div className="note"><Fechas t={t} /></div></td><td><Pill c={EST_CLS[st]}>{st}</Pill></td><td>{t.equipo || "—"}</td><td className="r num">{t.personas || "—"}</td><td className="r num">{tripDias(t) || "—"}</td><td className="r num">{t.metaVisitas || "—"}</td><td className="r num">{rg || "—"}</td><td className="r num">{e ? fmtMXN(e) : "—"}</td><td className="r num">{r ? fmtMXN(r) : "—"}</td><td className="r"><Variacion e={e} r={r} /></td>
            <td className="r num">{r && rg ? <>{fmtMXN(r / rg)} <span className="note">real</span></> : e && num(t.metaVisitas) ? <>{fmtMXN(e / num(t.metaVisitas))} <span className="note">est.</span></> : "—"}</td>
            <td className="note">{st === "Realizado" || st === "Cancelado" ? "" : `${t.vuelosComprados ? "✓" : "✗"} vuelos · ${t.hospedajeReservado ? "✓" : "✗"} hospedaje`}</td></tr>;
        }) : <tr><td colSpan={13} className="note" style={{ padding: 20 }}>No hay viajes en este semestre. Usa “+ Planear viaje”.</td></tr>}
      </tbody></table></div>
    </div>
  </section>;
}
