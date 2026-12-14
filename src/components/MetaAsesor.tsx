"use client";
import { useState } from "react";
import { MESES_L } from "@/lib/constantes";
import { fmtDY, fmtMes, fmtMXN, fmtMXNk, lvlP, pct, sgnMXN, unicos } from "@/lib/formato";
import { useApp } from "./contexto";
import { Avatar, CeldaDif, CeldaPct, Dinero, EncSec, Kpi, Lista, Pill, Prog } from "./ui";

const COLUMNAS = ["Meta", "Precierre", "Precierre / meta", "Real cerrado", "Cumplimiento", "Diferencia vs meta", "Real vs precierre"];
const Encabezado = ({ primera }: { primera: string }) => <thead><tr><th>{primera}</th>{COLUMNAS.map(c => <th className="r" key={c}>{c}</th>)}</tr></thead>;
const Persona = ({ a }: { a: string }) => <span className="adv"><Avatar n={a} /> {a}</span>;

export default function MetaAsesor({ oculta }: { oculta: boolean }) {
  const { m } = useApp();
  const [mes, setMes] = useState("");
  const meses = m.cfg.precierre.slice().sort((a, b) => b.mes.localeCompare(a.mes));
  if (!meses.length) return <section id="v-meta" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow" id="pc-eyebrow">Precierre del mes · Expansión</div><h2 id="pc-titulo">Meta por asesor</h2><p id="pc-meta"></p></div></div>
    <div id="pc-body"><div className="empty"><h3>Sin metas cargadas</h3><p>Agrega el mes en src/datos/precierre.ts.</p></div></div>
  </section>;

  const hist = meses.map(m.mesMeta), M = hist.find(h => h.P.mes === mes) || hist[0];
  const { P, L, AL, ventasMes, per, tot } = M, mesL = MESES_L[+P.mes.slice(5, 7) - 1], dif = tot.real - tot.meta, avance = tot.meta ? tot.real / tot.meta : 0;
  const advs = unicos(hist.flatMap(h => h.per.map(r => r.a))), cronologico = hist.slice().reverse();

  return <section id="v-meta" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow" id="pc-eyebrow">Meta vs precierre vs real · {mesL} {P.mes.slice(0, 4)}</div><h2 id="pc-titulo">Cumplimiento de {mesL}: {pct(tot.real, tot.meta)} de la meta</h2>
      <p id="pc-meta">{M.abierto ? "Mes en curso · " : ""}Precierre al {fmtDY(P.corte)} · Fuente: {P.fuente || "precierre del mes"} · Real: ventas &quot;Cerrado ganado&quot; del pipeline con mes de cierre en {mesL}.</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><Lista id="pc-mes" label="Mes del precierre" clase="focus-sel" opciones={meses.map(p => ({ v: p.mes, l: fmtMes(p.mes) }))} valor={P.mes} onChange={setMes} /></div></div>
    <div id="pc-body">
      <div className="kpis">
        <Kpi l="Meta del mes" v={fmtMXNk(tot.meta)} s={fmtMXN(tot.meta) + " MXN"} />
        <Kpi l="Precierre comprometido" v={fmtMXNk(tot.pre)} s={`${tot.preN} equipos · ${pct(tot.pre, tot.meta)} de la meta`} />
        <Kpi l="Real cerrado" v={fmtMXNk(tot.real)} color="var(--good)" s={`${+tot.realN.toFixed(1)} ventas · ${pct(tot.real, tot.meta)} de la meta`}><Prog p={avance} c={lvlP(avance)} /></Kpi>
        <Kpi l="Diferencia vs meta" v={sgnMXN(Math.round(dif))} color={dif < 0 ? "var(--bad)" : "var(--good)"} s={M.abierto ? "faltan para la meta del mes" : "cierre del mes"} />
      </div>

      <EncSec titulo="Cumplimiento por colaborador" sub="Meta contra precierre (lo comprometido) y contra lo realmente cerrado. Entre paréntesis, número de equipos." />
      <div className="tbl-wrap"><table className="pc-tbl"><Encabezado primera="Asesor" /><tbody>
        {per.map(r => <tr key={r.a}><td><Persona a={r.a} /></td><Dinero n={r.meta} /><td className="r num">{fmtMXN(r.pre)}{r.preN > 0 && <> <span className="note">({r.preN})</span></>}</td><CeldaPct a={r.pre} b={r.meta} /><td className="r num"><b>{fmtMXN(Math.round(r.real))}</b>{r.realN > 0 && <> <span className="note">({+r.realN.toFixed(1)})</span></>}</td><CeldaPct a={r.real} b={r.meta} /><CeldaDif d={r.real - r.meta} /><CeldaDif d={r.real - r.pre} /></tr>)}
        <tr className="pc-tot"><td><b>Total</b></td><Dinero n={tot.meta} /><td className="r num">{fmtMXN(tot.pre)} <span className="note">({tot.preN})</span></td><CeldaPct a={tot.pre} b={tot.meta} /><Dinero b n={Math.round(tot.real)} /><CeldaPct a={tot.real} b={tot.meta} /><CeldaDif d={dif} /><CeldaDif d={tot.real - tot.pre} /></tr>
      </tbody></table></div>

      <EncSec titulo="Histórico mensual · total Expansión" sub="Un renglón por mes con meta cargada. Se llena solo al agregar cada mes en el archivo de metas." />
      <div className="tbl-wrap"><table className="pc-tbl"><Encabezado primera="Mes" /><tbody>
        {hist.map(h => <tr key={h.P.mes} className={h.P.mes === P.mes ? "pc-sel" : undefined}><td><b>{fmtMes(h.P.mes)}</b>{h.abierto && <> <Pill c="s3">en curso</Pill></>}</td><Dinero n={h.tot.meta} /><Dinero n={h.tot.pre} /><CeldaPct a={h.tot.pre} b={h.tot.meta} /><Dinero b n={Math.round(h.tot.real)} /><CeldaPct a={h.tot.real} b={h.tot.meta} /><CeldaDif d={h.tot.real - h.tot.meta} /><CeldaDif d={h.tot.real - h.tot.pre} /></tr>)}
      </tbody></table></div>

      <EncSec titulo="Histórico mensual · por colaborador" sub="Real cerrado contra meta de cada mes, y el acumulado de todos los meses cargados." />
      <div className="tbl-wrap"><table className="pc-tbl"><thead><tr><th>Asesor</th>{cronologico.map(h => <th className="r" key={h.P.mes}>{fmtMes(h.P.mes)}</th>)}<th className="r">Meta acumulada</th><th className="r">Real acumulado</th><th className="r">Cumplimiento</th><th className="r">Diferencia</th></tr></thead><tbody>
        {advs.map(a => {
          const cs = cronologico.map(h => h.per.find(r => r.a === a) || { meta: 0, real: 0 }), mA = cs.reduce((s, c) => s + c.meta, 0), rA = cs.reduce((s, c) => s + c.real, 0);
          return <tr key={a}><td><Persona a={a} /></td>{cs.map((c, i) => <td className="r" key={i}><div className="num"><b>{fmtMXNk(c.real)}</b> / {fmtMXNk(c.meta)}</div>{c.meta ? <Pill c={lvlP(c.real / c.meta)}>{Math.round((c.real * 100) / c.meta)}%</Pill> : <span className="note">sin meta</span>}</td>)}<Dinero n={mA} /><Dinero b n={Math.round(rA)} /><CeldaPct a={rA} b={mA} /><CeldaDif d={rA - mA} /></tr>;
        })}
      </tbody></table></div>

      <EncSec titulo={`Detalle del precierre de ${mesL}`} sub="Equipos comprometidos para cerrar en el mes. En verde, los que ya se vendieron." />
      <div className="tbl-wrap"><table className="pc-tbl"><thead><tr><th></th><th>Cliente</th><th>Equipo</th><th>Asesor</th><th>Estatus</th><th className="r">Monto MXN</th></tr></thead><tbody>
        {L.length || AL.length ? <>
          {L.concat(AL).map((x, i) => <tr key={i} className={x.vendido ? "pc-ok" : ""}><td><Avatar n={x.asesor} /></td><td><b>{x.cliente || "Por definir"}</b></td><td>{x.equipo || "Por definir"}</td><td>{x.asesor}{x.aliado && <> <Pill c="s3">aliado</Pill></>}</td><td><Pill c={x.vendido ? "ok" : "warn"}>{x.vendido ? "Vendido" : "Por cerrar"}</Pill></td><Dinero b n={x.monto} /></tr>)}
          {L.length > 0 && <tr className="pc-tot"><td></td><td><b>Total asesores</b></td><td>{L.length} equipos</td><td></td><td>{L.filter(x => x.vendido).length} vendidos · {fmtMXN(tot.preV)}</td><Dinero b n={tot.pre} /></tr>}
          {AL.length > 0 && <tr className="pc-tot"><td></td><td><b>Total aliados</b></td><td>{AL.length} equipo{AL.length > 1 ? "s" : ""}</td><td></td><td>{AL.filter(x => x.vendido).length} vendidos · {fmtMXN(AL.filter(x => x.vendido).reduce((s, x) => s + x.monto, 0))}</td><Dinero b n={AL.reduce((s, x) => s + x.monto, 0)} /></tr>}
        </> : <tr><td colSpan={6} className="note">Sin precierre capturado para este mes.</td></tr>}
      </tbody></table></div>

      <EncSec titulo={`Cierre real de ${mesL}`} sub={`Ventas "Cerrado ganado" del pipeline con mes de cierre en ${mesL}. Es lo que cuenta como real en la tabla de arriba.`} />
      <div className="tbl-wrap"><table className="pc-tbl"><thead><tr><th></th><th>Cliente</th><th>Equipo</th><th>Asesor</th><th className="r">Monto MXN</th></tr></thead><tbody>
        {ventasMes.length ? <>
          {ventasMes.map((x, i) => <tr key={i} className="pc-ok"><td><Avatar n={x.asesor} /></td><td><b>{x.cliente}</b></td><td>{x.equipos}</td><td>{x.asesor}</td><Dinero b n={Number(x.monto) || 0} /></tr>)}
          <tr className="pc-tot"><td></td><td><b>Total</b></td><td>{ventasMes.length} ventas</td><td></td><Dinero b n={ventasMes.reduce((s, x) => s + (Number(x.monto) || 0), 0)} /></tr>
        </> : <tr><td colSpan={5} className="note">Todavía no hay ventas cerradas con mes de cierre en {mesL}.</td></tr>}
      </tbody></table></div>
    </div>
  </section>;
}
