"use client";
import { MES3 } from "@/lib/constantes";
import { fmtMXN, fmtMXNk, pct, sgnMXN, sumMonto, unicos } from "@/lib/formato";
import { advShare, zonaDe } from "@/lib/modelo";
import type { Oportunidad } from "@/lib/tipos";
import { useApp } from "./contexto";
import { CeldaAsesor, Kpi, Pill, Prog, Tabla } from "./ui";

const cambio = (a: number, b: number) => (a ? Math.round(((b - a) / a) * 100) : null);
const fmtCambio = (c: number | null) => (c === null ? "—" : (c > 0 ? "+" : "") + c + "%");
const clientes = (l: Oportunidad[]) => new Set(l.map(r => r.cliente.replace(/ #\d+$/, "").trim().toLowerCase())).size;
const rango = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

export default function Comparativo({ oculta }: { oculta: boolean }) {
  const { m } = useApp();
  const won = m.wonSales();
  const m26 = won.filter(r => r.mesCierre.startsWith("2026")).map(r => +r.mesCierre.slice(5, 7)), lim = m26.length ? Math.max(...m26) : 0;
  const hay = lim > 0 && won.some(r => r.mesCierre.startsWith("2025"));
  return <section id="v-comp" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">Tendencias</div><h2>Comparativo 2025 contra 2026</h2><p id="comp-meta">{hay && `Enero a ${MES3[lim - 1]} (los meses con ventas registradas en 2026) · ventas ganadas con mes de cierre`}</p></div></div>
    <div id="comp-body">{hay ? <Cuerpo won={won} lim={lim} /> : <p className="note">Aún no hay ventas con mes de cierre en 2025 y 2026 para comparar.</p>}</div>
  </section>;
}

function Cuerpo({ won, lim }: { won: (Oportunidad & { mesCierre: string })[]; lim: number }) {
  const by = (y: string, mes: number) => won.filter(r => r.mesCierre === y + "-" + String(mes).padStart(2, "0"));
  const tramo = (y: string, a: number, b: number) => rango(a, b).flatMap(x => by(y, x));
  const total = (y: string, mes: number) => sumMonto(by(y, mes));
  const w25 = tramo("2025", 1, lim), w26 = tramo("2026", 1, lim), t25 = sumMonto(w25), t26 = sumMonto(w26);
  const tk25 = w25.length ? t25 / w25.length : 0, tk26 = w26.length ? t26 / w26.length : 0, hasta = MES3[lim - 1];
  const mx = Math.max(1, ...rango(1, 12).map(x => Math.max(total("2025", x), total("2026", x))));

  const semestres = ([["Ene–Jun", 1, Math.min(6, lim)], ...(lim > 6 ? [["Jul–" + hasta, 7, lim]] : [])] as [string, number, number][])
    .map(([l, a, b]) => ({ l, x: sumMonto(tramo("2025", a, b)), y: sumMonto(tramo("2026", a, b)) }));
  const zonas = ["A", "B"].map(z => ({ z, x: sumMonto(w25.filter(r => zonaDe(r) === z)), y: sumMonto(w26.filter(r => zonaDe(r) === z)) }));
  const a25 = advShare(w25), a26 = advShare(w26), de = (o: typeof a25, k: string) => (o[k] || { m: 0 }).m;
  const asesores = unicos([...Object.keys(a25), ...Object.keys(a26)]).sort((a, b) => de(a26, b) + de(a25, b) - (de(a26, a) + de(a25, a)));

  // lectura automática
  const arriba: string[] = [], abajo: string[] = [];
  rango(1, lim).forEach(x => { const a = total("2025", x), b = total("2026", x); if (a || b) (b > a ? arriba : abajo).push(MES3[x - 1]); });
  const mejor = (y: string) => { let b = 0, bm = 0; rango(1, 12).forEach(x => { const s = total(y, x); if (s > b) { b = s; bm = x; } }); return bm ? MES3[bm - 1] + " (" + fmtMXNk(b) + ")" : "—"; };
  const s1 = cambio(semestres[0].x, semestres[0].y), s2 = lim > 6 ? cambio(semestres[1].x, semestres[1].y) : null;
  const lect = [
    `Ene–${hasta}: ${fmtMXNk(t26)} en 2026 contra ${fmtMXNk(t25)} en 2025 (${fmtCambio(cambio(t25, t26))}).`,
    s2 !== null ? `Primer semestre ${fmtCambio(s1)} y de julio a ${hasta} ${fmtCambio(s2)}: el ritmo de 2026 se concentró al inicio del año.` : `Primer semestre ${fmtCambio(s1)}.`,
    abajo.length ? `Meses en que 2026 quedó por debajo de 2025: ${abajo.join(", ")}.` : "",
    arriba.length ? `Meses en que 2026 quedó por encima: ${arriba.join(", ")}.` : "",
    `Mejor mes: ${mejor("2025")} en 2025 y ${mejor("2026")} en 2026.`,
    `Ticket promedio: ${fmtMXNk(tk25)} en 2025 y ${fmtMXNk(tk26)} en 2026.`,
  ].filter(Boolean);

  return <>
    <div className="kpis">
      <Kpi l={"Ventas ene–" + hasta} v={fmtMXNk(t26)} s={`2025: ${fmtMXNk(t25)} · ${fmtCambio(cambio(t25, t26))}`} hl />
      <Kpi l="Equipos vendidos" v={w26.length} s={`2025: ${w25.length} · ${fmtCambio(cambio(w25.length, w26.length))}`} />
      <Kpi l="Ticket promedio" v={fmtMXNk(tk26)} s={`2025: ${fmtMXNk(tk25)} · ${fmtCambio(cambio(tk25, tk26))}`} />
      <Kpi l="Promedio al mes" v={fmtMXNk(t26 / lim)} s={`2025: ${fmtMXNk(t25 / lim)} · meta 6 M`} />
      <Kpi l="Clientes distintos" v={clientes(w26)} s={`2025: ${clientes(w25)}`} />
    </div>
    <div className="panel" style={{ marginTop: 20 }}><h3>Mes por mes <span className="eyebrow"><span className="dot y25" /> 2025 <span className="dot y26" /> 2026</span></h3><Tabla head={[["Mes"], ["Ventas 2025", 1], ["MXN 2025", 1], ["Ventas 2026", 1], ["MXN 2026", 1], ["Comparativo"], ["Diferencia", 1], ["Variación", 1], [""]]}>{rango(1, 12).map(x => {
      const a = by("2025", x), b = by("2026", x), s25 = sumMonto(a), s26 = sumMonto(b), futuro = x > lim;
      return <tr key={x}><td><b>{MES3[x - 1]}</b></td><td className="r num">{a.length}</td><td className="r num">{fmtMXN(s25)}</td><td className="r num">{b.length}</td><td className="r num">{fmtMXN(s26)}</td><td style={{ minWidth: 170 }}><div className="cmpbars"><Prog p={s25 / mx} c="y25" /><Prog p={s26 / mx} c="y26" /></div></td><td className="r num">{futuro ? "—" : sgnMXN(s26 - s25)}</td><td className="r num">{futuro ? "—" : fmtCambio(cambio(s25, s26))}</td>
        <td>{futuro ? <span className="note">{x === lim + 1 ? "en curso" : "pendiente"}</span> : !s25 && !s26 ? <span className="note">sin ventas</span> : s26 > s25 ? <Pill c="ok">2026 arriba</Pill> : s26 < s25 ? <Pill c="bad">2026 abajo</Pill> : null}</td></tr>;
    })}</Tabla></div>
    <div className="panel" style={{ marginTop: 20 }}><h3>Lectura de tendencias</h3><ul className="lect">{lect.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
    <div className="grid2" style={{ marginTop: 20 }}>
      <div className="panel"><h3>Por semestre</h3><Tabla head={[["Periodo"], ["2025", 1], ["2026", 1], ["Variación", 1]]}>{semestres.map(({ l, x, y }) => <tr key={l}><td><b>{l}</b></td><td className="r num">{fmtMXN(x)}</td><td className="r num">{fmtMXN(y)}</td><td className="r"><Pill c={y >= x ? "ok" : "bad"}>{fmtCambio(cambio(x, y))}</Pill></td></tr>)}</Tabla></div>
      <div className="panel"><h3>Por zona</h3><Tabla head={[["Zona"], ["2025", 1], ["2026", 1], ["Variación", 1]]}>{zonas.map(({ z, x, y }) => <tr key={z}><td><b>Zona {z}</b></td><td className="r num">{fmtMXN(x)} <span className="note">{pct(x, t25)}</span></td><td className="r num">{fmtMXN(y)} <span className="note">{pct(y, t26)}</span></td><td className="r"><Pill c={y >= x ? "ok" : "bad"}>{fmtCambio(cambio(x, y))}</Pill></td></tr>)}</Tabla></div>
    </div>
    <div className="panel" style={{ marginTop: 20 }}><h3>Por asesor <span className="eyebrow">ventas compartidas por partes iguales</span></h3><Tabla head={[["Asesor"], ["2025", 1], ["2026", 1], ["Diferencia", 1]]}>{asesores.map(k => {
      const x = de(a25, k), y = de(a26, k);
      return <tr key={k}><td><CeldaAsesor a={k} /></td><td className="r num">{x ? fmtMXN(x) : "—"}</td><td className="r num">{y ? fmtMXN(y) : "—"}</td><td className="r num">{sgnMXN(y - x)}</td></tr>;
    })}</Tabla></div>
    <p className="note" style={{ marginTop: 12 }}>2025 trae ventas de febrero a noviembre; no hay registros de enero ni de diciembre de 2025. Los meses sin dato aparecen en cero.</p>
  </>;
}
