"use client";
import { useState } from "react";
import { META_MES, ZONAS, ZONA_PESO } from "@/lib/constantes";
import { addMonths, fmtMes, fmtMXN, fmtMXNk, grpBy, lvlP, num, pct, sumMonto, unicos } from "@/lib/formato";
import { advShare, catDe, esVentaPrevia, zonaDe } from "@/lib/modelo";
import { useApp } from "./contexto";
import { Avatar, CeldaAsesor, Kpi, Lista, Pill, Prog, Tabla } from "./ui";

const mesesEntre = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)) + 1;

export default function Ventas({ anio: Y, oculta }: { anio: "2026" | "2025"; oculta: boolean }) {
  const { m } = useApp();
  const [mes, setMes] = useState<string | null>(null);
  const won = m.wonSales().filter(r => r.mesCierre.startsWith(Y));
  const meses = unicos(won.map(r => r.mesCierre)).sort(), ultimo = meses[meses.length - 1] || "";
  const cur = mes === null || (mes && !meses.includes(mes)) ? ultimo : mes;
  const sc = cur ? won.filter(r => r.mesCierre === cur) : won;
  const span = cur ? 1 : meses.length ? mesesEntre(meses[0], ultimo) : 1;
  const meta = META_MES * span, total = sumMonto(sc), n = sc.length, p = meta ? total / meta : 0;
  const periodo = cur ? fmtMes(cur) : meses.length ? fmtMes(meses[0]) + " a " + fmtMes(ultimo) : "sin ventas con mes de cierre";

  const zonas = ZONAS.map(z => { const l = sc.filter(r => zonaDe(r) === z), real = sumMonto(l), mt = meta * ZONA_PESO[z]; return { z, n: l.length, real, mt, pc: mt ? real / mt : 0 }; });
  const porMonto = (k: (r: (typeof sc)[number]) => string) => grpBy(sc, k).map(([c, l]) => ({ c, n: l.length, s: sumMonto(l) })).sort((a, b) => b.s - a.s);
  const cats = porMonto(r => catDe(r) || "Sin categoría"), embs = porMonto(r => (r.embajador || "").trim() || "Sin embajador");
  const adv = Object.entries(advShare(sc)).sort((a, b) => b[1].m - a[1].m);
  const evo: string[] = [];
  if (meses.length) for (let x = meses[0]; x <= ultimo; x = addMonths(x, 1)) evo.push(x);
  const visitas = m.rows.filter(r => !esVentaPrevia(r));
  const sinMes = Y === "2026" ? m.rows.filter(r => r.etapa === "W" && !r.mesCierre).length : 0, sinCat = sc.filter(r => !catDe(r)).length;
  const avisos = [sinMes ? `${sinMes} registro(s) ganado(s) sin mes de cierre no entran al reporte (captúralo al editarlos).` : "", sinCat ? `${sinCat} venta(s) del periodo sin categoría de equipo.` : ""].filter(Boolean);

  return <section id={Y === "2026" ? "v-r26" : "v-r25"} hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">{Y === "2026" ? "Reporte ejecutivo mensual · Proyecto Formal de Expansión 2027" : "Histórico · registro de ventas 2025"}</div><h2>Ventas {Y}</h2>
      <p id={`rp${Y}-meta`}>{(Y === "2026" ? `Meta formal: ${fmtMXN(META_MES)} al mes (65 % zona A, 25 % B, 10 % C)` : `Referencia: la meta formal de ${fmtMXN(META_MES)} al mes se definió para 2027; en 2025 aún no existía`) + ` · periodo: ${periodo}`}</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><Lista id={`rp${Y}-mes`} label={`Mes del reporte ${Y}`} clase="focus-sel" opciones={meses.slice().reverse().map(x => ({ v: x, l: fmtMes(x) }))} valor={cur} onChange={setMes}><option value="">Acumulado {Y}</option></Lista></div></div>
    <div id={`rp${Y}-body`}>
      <div className="kpis">
        <Kpi l="Ventas del periodo" v={fmtMXNk(total)} s={`de ${fmtMXNk(meta)} de referencia · ${Math.round(p * 100)}%`} hl />
        <Kpi l="Equipos vendidos" v={n} s={n ? "ticket promedio " + fmtMXNk(total / n) : "sin ventas"} />
        <Kpi l={total >= meta ? "Sobre la referencia" : "Falta para 6 M"} v={total >= meta ? "+" + fmtMXNk(total - meta) : fmtMXNk(meta - total)} s={"referencia de " + fmtMXNk(meta)} />
        <Kpi l="Clientes nuevos" v={sc.filter(r => r.tipo === "Nuevo").length} s="ventas a clientes nuevos" />
        <Kpi l="Reactivados" v={sc.filter(r => r.reactivado).length} s="clientes reactivados" />
        <Kpi l="Por referido" v={sc.filter(r => r.referido).length} s="ventas de referidos" />
      </div>
      <div className="grid2" style={{ marginTop: 20 }}>
        <div className="panel"><h3>Ventas por zona</h3><Tabla head={[["Zona"], ["Peso", 1], ["Referencia", 1], ["Real", 1], ["Cumpl.", 1], ["Ventas", 1]]}>{zonas.map(x => <tr key={x.z}><td><b>Zona {x.z}</b></td><td className="r num">{Math.round(ZONA_PESO[x.z] * 100)}%</td><td className="r num">{fmtMXN(x.mt)}</td><td className="r num">{fmtMXN(x.real)}</td><td className="r"><Pill c={lvlP(x.pc)}>{Math.round(x.pc * 100)}%</Pill></td><td className="r num">{x.n}</td></tr>)}</Tabla></div>
        <div className="panel"><h3>Ventas por categoría</h3><Tabla head={[["Categoría"], ["Ventas", 1], ["MXN", 1], ["% del total", 1]]} vacio="Sin ventas en el periodo.">{cats.map(x => <tr key={x.c}><td><b>{x.c}</b></td><td className="r num">{x.n}</td><td className="r num">{fmtMXN(x.s)}</td><td className="r num">{pct(x.s, total)}</td></tr>)}</Tabla></div>
      </div>
      <div className="grid2" style={{ marginTop: 20 }}>
        <div className="panel"><h3>Por asesor</h3><Tabla head={[["Asesor"], ["Ventas", 1], ["MXN", 1], ["Ticket", 1]]} vacio="Sin ventas en el periodo.">{adv.map(([k, v]) => <tr key={k}><td><CeldaAsesor a={k} /></td><td className="r num">{v.n % 1 ? v.n.toFixed(1) : v.n}</td><td className="r num">{fmtMXN(v.m)}</td><td className="r num">{fmtMXN(v.m / v.n)}</td></tr>)}</Tabla></div>
        <div className="panel"><h3>Conversión por embajador</h3><Tabla head={[["Embajador"], ["Ventas", 1], ["MXN", 1], ["% del total", 1]]} vacio="Sin ventas en el periodo.">{embs.map(x => <tr key={x.c}><td>{x.c === "Sin embajador" ? <b>{x.c}</b> : <span className="advcell"><Avatar n={x.c} /><b>{m.asesorInfo(x.c)?.nombre || x.c}</b></span>}</td><td className="r num">{x.n}</td><td className="r num">{fmtMXN(x.s)}</td><td className="r num">{pct(x.s, total)}</td></tr>)}</Tabla></div>
      </div>
      <div className="panel" style={{ marginTop: 20 }}><h3>Evolución mensual contra la referencia de 6 M</h3><Tabla head={[["Mes"], ["Ventas", 1], ["MXN", 1], ["Avance"], ["% de 6 M", 1]]} vacio="Aún no hay ventas con mes de cierre.">{evo.map(x => {
        const l = won.filter(r => r.mesCierre === x), s = sumMonto(l), pc = s / META_MES;
        return <tr key={x} style={x === cur ? { background: "var(--surface-2)" } : undefined}><td><b>{fmtMes(x)}</b></td><td className="r num">{l.length}</td><td className="r num">{fmtMXN(s)}</td><td style={{ minWidth: 180 }}><Prog p={pc} /></td><td className="r"><Pill c={lvlP(pc)}>{Math.round(pc * 100)}%</Pill></td></tr>;
      })}</Tabla></div>
      {Y === "2026" && <div className="panel" style={{ marginTop: 20 }}><h3>Conversión visita → cotización → cierre <span className="eyebrow">giras formalizadas</span></h3><Tabla head={[["Zona"], ["Visitas", 1], ["Con opciones o cotización", 1], ["Cierre", 1]]}>{ZONAS.map(z => {
        const l = visitas.filter(r => zonaDe(r) === z), cot = l.filter(r => ["3", "4", "W", "L"].includes(r.etapa) || num(r.opciones) > 0).length, w = l.filter(r => r.etapa === "W").length;
        return <tr key={z}><td><b>Zona {z}</b></td><td className="r num">{l.length}</td><td className="r num">{cot} <span className="note">{pct(cot, l.length)}</span></td><td className="r num">{w} <span className="note">{pct(w, l.length)}</span></td></tr>;
      })}</Tabla></div>}
      {avisos.length > 0 && <p className="note" style={{ marginTop: 12 }}>{avisos.join(" ")}</p>}
    </div>
  </section>;
}
