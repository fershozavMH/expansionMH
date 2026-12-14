"use client";
import { useMemo, useState } from "react";
import { ACTIVE, CATS, STAGES, TYPES, ZONAS } from "@/lib/constantes";
import { daysSince, fmtDate, fmtMes, fmtMXN, fmtMXNk, num, sumMonto, thisMonth, unicos } from "@/lib/formato";
import { bloq, catDe, esPrio, histDe, porFechaAsc, principal, prioMes, stageName, zonaDe } from "@/lib/modelo";
import { USUARIO } from "@/lib/constantes";
import type { Oportunidad } from "@/lib/tipos";
import { useApp } from "./contexto";
import { BarraCRM, MarcaCRM, useCRM } from "./CrmPipeline";
import { ExTag, Lista, Pill, PillEstatus, PillTemp, type Opc } from "./ui";

const ETAPAS: Opc[] = STAGES.map(s => ({ v: s.k, l: s.n }));
const ZONAS_OPC: Opc[] = ZONAS.map(z => ({ v: z, l: "Zona " + z }));
const CATS_OPC: Opc[] = CATS.map(c => ({ v: c, l: c })).concat([{ v: "-", l: "Sin categoría" }]);
const CRM_OPC: Opc[] = [{ v: "ligado", l: "Ligados al CRM" }, { v: "sin", l: "Sin vínculo con CRM" }, { v: "dif", l: "Con diferencias del CRM" }];

export default function Pipeline({ oculta }: { oculta: boolean }) {
  const { m, abrirCliente, accion, filtroViaje, setFiltroViaje, guardarFila } = useApp();
  const { rows } = m;
  const [busca, setBusca] = useState(""), [asesor, setAsesor] = useState(""), [etapa, setEtapa] = useState(""), [tipo, setTipo] = useState("");
  const [zona, setZona] = useState(""), [cat, setCat] = useState(""), [prio, setPrio] = useState(false), [agrupar, setAgrupar] = useState(true);
  const [intento, setIntento] = useState(0), [fCrm, setFCrm] = useState("");
  const crm = useCRM(!oculta), { vinculos, conDif } = crm;

  const viajes = m.allTripNames(), asesores = unicos(rows.map(r => r.asesor).filter((a): a is string => !!a)).sort();
  const ft = viajes.includes(filtroViaje) ? filtroViaje : "", fa = asesores.includes(asesor) ? asesor : "";

  const { list, shown } = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const list = rows.filter(r => (!ft || r.viaje === ft) && (!fa || r.asesor === fa) && (!etapa || r.etapa === etapa) && (!tipo || r.tipo === tipo) && (!prio || esPrio(r))
      && (!zona || zonaDe(r) === zona) && (!cat || (cat === "-" ? !catDe(r) : catDe(r) === cat))
      && (!fCrm || (fCrm === "ligado" ? !!vinculos.get(r.id)?.resumen : fCrm === "sin" ? !vinculos.get(r.id)?.resumen : conDif.has(r.id)))
      && (!q || [r.cliente, r.contacto, r.equipos, r.ciudad, r.region, r.industria, r.asesor, r.notas, r.temperatura, r.ventana, r.presupuesto].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => (a.viaje || "").localeCompare(b.viaje || "") || (a.cliente || "").localeCompare(b.cliente || ""));
    if (!agrupar) return { list, shown: list };
    // un renglón por cliente, con el registro principal entre los que cumplen los filtros
    const enLista = new Set(list), vistos = new Set<string>(), shown: Oportunidad[] = [];
    list.forEach(r => {
      const g = m.grupoDe(r), k = g[0].id;
      if (vistos.has(k)) return;
      vistos.add(k);
      shown.push(principal(g.filter(x => enLista.has(x))));
    });
    return { list, shown };
  }, [m, rows, busca, ft, fa, etapa, tipo, prio, zona, cat, agrupar, fCrm, vinculos, conDif]);

  async function cambiarEtapa(cur: Oportunidad, nueva: string) {
    const patch: Partial<Oportunidad> = { etapa: nueva };
    if (nueva === "W" && !cur.mesCierre) patch.mesCierre = thisMonth();
    if (cur.etapa !== nueva) {
      const now = new Date().toISOString();
      patch.etapaDesde = now;
      patch.historial = porFechaAsc(histDe(cur).concat([{ tipo: "estatus", origen: "Manual", autor: USUARIO, fecha: now, texto: `Etapa: ${stageName(cur.etapa)} → ${stageName(nueva)}` }]));
    }
    if (!(await guardarFila(cur.id, patch, true))) setIntento(i => i + 1);
  }

  return <section id="v-pipe" hidden={oculta}>
    <div className="sec-h"><div><div className="eyebrow">Base maestra</div><h2>Clientes visitados</h2><p>Un registro por cliente y necesidad. Cambia la etapa directo en la tabla; haz clic en el renglón para editar el detalle.</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn" onClick={() => accion("importar")}>Importar CSV</button><button className="btn" onClick={() => accion("exportar")}>Exportar CSV</button><button className="btn primary" onClick={() => abrirCliente()}>+ Agregar cliente</button></div></div>
    <div className="toolbar">
      <input className="grow" id="q" type="search" placeholder="Buscar cliente, equipo, ciudad…" aria-label="Buscar" value={busca} onChange={e => setBusca(e.target.value)} />
      <Lista id="f-trip" label="Viaje" opciones={viajes} valor={ft} onChange={setFiltroViaje}><option value="">Todos los viajes</option></Lista>
      <Lista id="f-adv" label="Asesor" opciones={asesores} valor={fa} onChange={setAsesor}><option value="">Todos los asesores</option></Lista>
      <Lista id="f-stage" label="Etapa" opciones={ETAPAS} valor={etapa} onChange={setEtapa}><option value="">Todas las etapas</option></Lista>
      <Lista id="f-type" label="Tipo de cliente" opciones={TYPES} valor={tipo} onChange={setTipo}><option value="">Todo tipo</option></Lista>
      <Lista id="f-zona" label="Zona" opciones={ZONAS_OPC} valor={zona} onChange={setZona}><option value="">Todas las zonas</option></Lista>
      <Lista id="f-cat" label="Categoría del equipo" opciones={CATS_OPC} valor={cat} onChange={setCat}><option value="">Todas las categorías</option></Lista>
      {crm.estado?.configurado && <Lista id="f-crm" label="CRM" opciones={CRM_OPC} valor={fCrm} onChange={setFCrm}><option value="">CRM: todos</option></Lista>}
      <label className="chk"><input type="checkbox" id="f-prio" checked={prio} onChange={e => setPrio(e.target.checked)} /> Solo prioritarios del mes</label>
      <label className="chk"><input type="checkbox" id="f-grupo" checked={agrupar} onChange={e => setAgrupar(e.target.checked)} /> Un renglón por cliente</label>
    </div>
    <BarraCRM crm={crm} />
    <div className="tbl-wrap" style={{ maxHeight: "70vh" }}><table><thead><tr><th></th><th>Cliente</th><th>Viaje / ciudad</th><th>Industria</th><th>Tipo</th><th>Equipo solicitado</th><th>Asesor</th><th>Etapa</th><th className="r">Opc.</th><th>Siguiente paso</th><th className="r">Monto MXN</th><th>Actualizado</th></tr></thead><tbody id="pipe-body">
      {shown.length ? shown.map(r => {
        const g = agrupar ? m.grupoDe(r) : [r], cp = g.filter(x => x.etapa === "W"), ab = g.filter(x => ACTIVE.has(x.etapa));
        return <tr className="clickable" key={r.id} onClick={() => abrirCliente(r)}>
          <td>{esPrio(r) && <span className="star" title={"Prioridad " + fmtMes(prioMes(r))}>★</span>}</td>
          <td><b>{r.cliente}</b>{r.contacto && r.contacto !== r.cliente && <div className="note">{r.contacto}</div>}{r.temperatura && <div><PillTemp t={r.temperatura} /></div>}<MarcaCRM v={vinculos.get(r.id)} />
            {g.length > 1 && <div className="cli-sum">{cp.length > 0 && <Pill c="ok">{cp.length} {cp.length === 1 ? "compra" : "compras"} · {fmtMXNk(sumMonto(cp))}</Pill>}{(ab.length > 1 || (ab.length > 0 && cp.length > 0)) && <> <Pill c="s3">{ab.length} {ab.length === 1 ? "oportunidad abierta" : "oportunidades abiertas"}</Pill></>}</div>}</td>
          <td>{r.viaje || "—"}<div className="note">{[r.ciudad, r.region].filter(Boolean).join(", ")}</div><div className="note">Zona {zonaDe(r)}{catDe(r) ? " · " + catDe(r) : ""}{r.etapa === "W" && r.mesCierre ? " · vendido " + fmtMes(r.mesCierre) : ""}</div></td>
          <td>{r.industria || ""}</td><td>{r.tipo || ""}</td>
          <td style={{ minWidth: 200 }}>{r.equipos || ""}{r.ventana && <div className="note">Ventana: {r.ventana}</div>}</td><td>{r.asesor || "—"}<ExTag n={r.asesor} /></td>
          <td><select className="inline-sel" key={`${r.etapa}-${r.actualizado}-${intento}`} aria-label={"Etapa de " + r.cliente} defaultValue={r.etapa} disabled={bloq(r, "etapa")} title={bloq(r, "etapa") ? "La etapa viene del CRM" : undefined} onClick={e => e.stopPropagation()} onChange={e => cambiarEtapa(r, e.target.value)}>{STAGES.map(st => <option key={st.k} value={st.k}>{st.n}</option>)}</select></td>
          <td className="r num">{num(r.opciones)}</td>
          <td style={{ minWidth: 170 }}>{r.siguientePaso || "—"}<div className="note">{fmtDate(r.fechaSiguientePaso)}</div><PillEstatus r={r} soloAlertas /></td>
          <td className="r num">{fmtMXN(num(r.monto))}</td>
          <td className="note num">{r.actualizado ? daysSince(r.actualizado) + " d" : ""}</td></tr>;
      }) : <tr><td colSpan={12} className="note" style={{ padding: 24 }}>{rows.length ? "Ningún registro coincide con los filtros." : "Aún no hay clientes. Usa “+ Agregar cliente” o “Importar CSV”."}</td></tr>}
    </tbody></table></div>
    <div className="pipe-foot">
      <p className="note" id="pipe-count">{agrupar ? `${shown.length} clientes · ${list.length} de ${rows.length} registros` : `${list.length} de ${rows.length} registros`}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn sm" onClick={() => accion("respaldar")}>Descargar respaldo (JSON)</button><button className="btn sm" onClick={() => accion("restaurar")}>Restaurar respaldo</button></div>
    </div>
  </section>;
}
