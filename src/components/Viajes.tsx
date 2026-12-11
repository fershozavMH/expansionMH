"use client";
import { ACTIVE, EST_CLS, STAGES, STAGE_COLORS } from "@/lib/constantes";
import { fmtDate, fmtMes, fmtMXN, sumMonto, topCount } from "@/lib/formato";
import { sumG } from "@/lib/modelo";
import { useApp } from "./contexto";
import { BarraEtapas, Equipo, Pill } from "./ui";

export default function Viajes({ oculta }: { oculta: boolean }) {
  const { m, abrirViaje, setFiltroViaje, ir } = useApp();
  const names = m.allTripNames();
  return <section id="v-trips" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">Histórico de giras</div><h2>Resultados por viaje</h2><p>Lo que dejó cada visita: clientes, avance, industrias y equipos más pedidos.</p></div>
      <button className="btn" id="add-trip" onClick={() => abrirViaje()}>+ Registrar viaje</button></div>
    <div className="legend" id="stage-legend" style={{ marginBottom: 12 }}>{STAGES.map(s => <span key={s.k}><i style={{ background: STAGE_COLORS[s.k], border: "1px solid var(--line)" }} />{s.n}</span>)}</div>
    <div className="trips" id="trips">
      {names.length ? names.map(nm => {
        const t = m.tripRec(nm), rs = m.rows.filter(r => r.viaje === nm), act = rs.filter(r => ACTIVE.has(r.etapa));
        const inds = topCount(rs.map(r => r.industria)), eq = topCount(rs.flatMap(r => (r.equipos || "").split(/[,;\/]/).map(x => x.trim())));
        const est = m.tripEstatus(t), pres = sumG(t.presupuesto), gas = sumG(t.gasto);
        const fechas = t.fechaInicio ? fmtDate(t.fechaInicio) + (t.fechaFin ? " – " + fmtDate(t.fechaFin) : "") + " " + t.fechaInicio.slice(0, 4) : t.mes ? fmtMes(t.mes) + " · fechas por definir" : "";
        return <article className="trip" key={nm}><div><h4>{nm}</h4><div className="meta">{[t.region, fechas].filter(Boolean).join(" · ") || "Sin fechas registradas"}</div>
          <div style={{ marginTop: 4 }}><Pill c={EST_CLS[est]}>{est}</Pill>{t.equipo && <> <span className="team"><Equipo t={t} /></span></>}{(pres > 0 || gas > 0) && <> <span className="note">· {pres ? "Presupuesto " + fmtMXN(pres) : ""}{pres && gas ? " · " : ""}{gas ? "Real " + fmtMXN(gas) : ""}</span></>}</div></div>
          <BarraEtapas rs={rs} />
          <dl><dt>Clientes</dt><dd>{new Set(rs.map(r => r.cliente)).size}</dd>
            <dt>Activos (etapas 1–4)</dt><dd>{act.length}</dd>
            <dt>Ganados</dt><dd>{rs.filter(r => r.etapa === "W").length}</dd>
            <dt>Pipeline activo</dt><dd>{fmtMXN(sumMonto(act))}</dd>
            <dt>Industrias</dt><dd>{inds.map(x => x[0]).join(", ") || "—"}</dd>
            <dt>Equipos más pedidos</dt><dd>{eq.map(x => x[0] + " (" + x[1] + ")").join(", ") || "—"}</dd></dl>
          <div className="acts"><button className="btn sm" onClick={() => { setFiltroViaje(nm); ir("pipe"); }}>Ver en pipeline →</button><button className="btn sm" onClick={() => abrirViaje(t)}>Editar viaje</button></div></article>;
      }) : <div className="empty"><h3>Sin viajes registrados</h3><p>Registra cada gira con su región y fechas para comparar resultados entre viajes.</p></div>}
    </div>
  </section>;
}
