"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { GASTOS, TRIP_EST } from "@/lib/constantes";
import { fmtMXN, num } from "@/lib/formato";
import { sumG, tripMes } from "@/lib/modelo";
import type { Viaje } from "@/lib/tipos";
import { useApp } from "./contexto";
import { Campo, Selector } from "./FichaCliente";

export default function FichaViaje({ viaje: t }: { viaje: Partial<Viaje> }) {
  const app = useApp();
  const [m] = useState(app.m);
  const isNew = !t.id, oldName = t.nombre || "";
  const linked = m.rows.filter(r => r.viaje === oldName).length;
  const P = t.presupuesto || {}, G = t.gasto || {}, C = t.calc || {};

  const [totales, setTotales] = useState({ e: sumG(P), r: sumG(G) }), [armado, setArmado] = useState(false);
  const form = useRef<HTMLFormElement>(null), ocupado = useRef(false);
  const campo = (id: string) => form.current!.querySelector<HTMLInputElement>("#" + id)!;
  useEffect(() => { form.current?.querySelector<HTMLInputElement>("#t-nombre")?.focus(); }, []);

  const nv = (id: string) => { const v = campo(id).value; return v === "" ? "" : +v; };
  const numero = (id: string) => num(campo(id).value);
  const suma = (pref: string) => GASTOS.reduce((a, [k]) => a + numero(pref + k), 0);
  const sumar = () => setTotales({ e: suma("pe-"), r: suma("pr-") });

  function calcular() {
    const per = numero("t-personas"), n = numero("c-noches"), d = numero("c-dias");
    const llenar = (k: string, de: string, veces: number) => { if (campo(de).value !== "") campo("pe-" + k).value = String(Math.round(veces * numero(de))); };
    llenar("vuelos", "c-vuelo", per);
    llenar("hospedaje", "c-hotel", per * n);
    llenar("viaticos", "c-viat", per * d);
    llenar("auto", "c-auto", d);
    llenar("combustible", "c-comb", 1);
    llenar("otros", "c-otros", 1);
    if (!per && ["c-vuelo", "c-hotel", "c-viat"].some(id => campo(id).value)) app.toast("Captura el número de personas para calcular vuelos, hotel y viáticos.");
    sumar();
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const val = (id: string) => campo(id).value, nombre = val("t-nombre").trim();
    if (!nombre || ocupado.current) return;
    if (!val("t-ini") && !val("t-mes")) {
      app.toast("Captura el mes planeado o la fecha de inicio: el planning y el diagnóstico agrupan los viajes por mes.");
      return campo("t-mes").focus();
    }
    const obj = (pref: string) => Object.fromEntries(GASTOS.map(([k]) => [k, nv(pref + k)]));
    const data: Viaje = {
      nombre, region: val("t-region").trim(), estatus: val("t-est"), mes: val("t-ini") ? val("t-ini").slice(0, 7) : val("t-mes"),
      fechaInicio: val("t-ini"), fechaFin: val("t-fin"), equipo: val("t-equipo").trim(), personas: nv("t-personas"), metaVisitas: nv("t-meta"),
      objetivo: val("t-obj").trim(), presupuesto: obj("pe-"), gasto: obj("pr-"),
      calc: { noches: nv("c-noches"), dias: nv("c-dias"), vuelo: nv("c-vuelo"), hotel: nv("c-hotel"), viaticos: nv("c-viat"), auto: nv("c-auto"), combustible: nv("c-comb"), otros: nv("c-otros") },
      vuelosComprados: campo("t-vuelos").checked, hospedajeReservado: campo("t-hotel").checked, notas: val("t-notas").trim(),
    };
    ocupado.current = true;
    try {
      if (isNew) await app.agregar("viajes", data); else await app.actualizar([{ col: "viajes", id: t.id!, datos: data }]);
      if (oldName && nombre !== oldName)
        await app.actualizar(app.m.rows.filter(x => x.viaje === oldName).map(r => ({ col: "oportunidades" as const, id: r.id, datos: { viaje: nombre, actualizado: new Date().toISOString() } })));
      app.toast(isNew ? "Viaje registrado" : "Viaje actualizado");
      app.cerrar();
    } catch (err) { app.fallo(err); }
    ocupado.current = false;
  }

  async function eliminar() {
    if (!armado) return setArmado(true);
    try { await app.eliminar("viajes", t.id!); app.toast("Viaje eliminado"); app.cerrar(); } catch (err) { app.fallo(err); }
  }

  return <div className="drawer" id="drw" onClick={e => { if (e.target === e.currentTarget) app.cerrar(); }}><form id="frm" noValidate ref={form} onSubmit={guardar}><div><div className="eyebrow">Catálogo y planeación de giras</div><h3>{oldName ? "Editar viaje" : "Registrar viaje"}</h3></div>
    <div className="fgrid">
      <Campo l="Nombre del viaje *" id="t-nombre" val={t.nombre} extra="full" />
      <Campo l="Región / estados" id="t-region" val={t.region} extra="full" />
      <Selector l="Estatus" id="t-est" opts={TRIP_EST} val={t.estatus || m.tripEstatus(t)} />
      <Campo l="Mes planeado" id="t-mes" val={t.mes || tripMes(t as Viaje)} type="month" />
      <label className="f ">Inicio<input id="t-ini" type="date" defaultValue={t.fechaInicio ?? ""} onInput={e => { const v = e.currentTarget.value; if (v) campo("t-mes").value = v.slice(0, 7); }} /></label>
      <Campo l="Fin" id="t-fin" val={t.fechaFin} type="date" />
      <Campo l="Equipo que viaja (separa con comas; usa punto y coma para separar grupos)" id="t-equipo" val={t.equipo} extra="full" />
      <Campo l="Personas" id="t-personas" val={t.personas} type="number" />
      <Campo l="Meta de visitas" id="t-meta" val={t.metaVisitas} type="number" />
      <label className="f full">Objetivo / plazas a cubrir<textarea id="t-obj" rows={2} defaultValue={t.objetivo || ""} /></label>
    </div>
    <div><div className="eyebrow" style={{ marginBottom: 6 }}>Gastos operativos de campo (MXN)</div>
      <details className="calc" open={!!(C.noches || C.hotel || C.vuelo) || undefined}><summary>Calculadora de estimado</summary>
        <div className="fgrid" style={{ marginTop: 8 }}>
          <Campo l="Noches" id="c-noches" val={C.noches} type="number" /><Campo l="Días de campo" id="c-dias" val={C.dias} type="number" />
          <Campo l="Vuelo / boleto por persona" id="c-vuelo" val={C.vuelo} type="number" /><Campo l="Hotel por noche por persona" id="c-hotel" val={C.hotel} type="number" />
          <Campo l="Viáticos por día por persona" id="c-viat" val={C.viaticos} type="number" /><Campo l="Renta de auto por día" id="c-auto" val={C.auto} type="number" />
          <Campo l="Combustible y casetas (total)" id="c-comb" val={C.combustible} type="number" /><Campo l="Otros (total)" id="c-otros" val={C.otros} type="number" />
        </div>
        <button type="button" className="btn sm" id="c-calc" style={{ marginTop: 8 }} onClick={calcular}>Calcular y llenar el estimado</button>
        <p className="note" style={{ margin: "6px 0 0" }}>Usa el número de personas de arriba. Solo llena los conceptos con tarifa capturada.</p>
      </details>
      <div className="gtable" onInput={sumar}><span></span><b>Estimado</b><b>Real</b>
        {GASTOS.map(([k, l]) => <Concepto key={k} k={k} l={l} e={P[k]} r={G[k]} />)}
        <b>Total</b><b id="tot-e" className="num">{fmtMXN(totales.e)}</b><b id="tot-r" className="num">{fmtMXN(totales.r)}</b>
      </div>
    </div>
    <div className="fgrid">
      <label className="chk"><input type="checkbox" id="t-vuelos" defaultChecked={!!t.vuelosComprados} /> Vuelos / boletos comprados</label>
      <label className="chk"><input type="checkbox" id="t-hotel" defaultChecked={!!t.hospedajeReservado} /> Hospedaje reservado</label>
      <label className="f full">Notas de logística<textarea id="t-notas" rows={2} defaultValue={t.notas || ""} /></label>
    </div>
    <p className="note">Nombre sugerido: “Ciudad – Ciudad · Mes Año”. Usa el mismo nombre al capturar clientes.{linked > 0 && ` Si cambias el nombre se actualizarán los ${linked} registros de este viaje.`}</p>
    <div className="f-acts"><div>{!isNew && !linked && <button type="button" className="btn danger" id="del" onClick={eliminar}>{armado ? "Confirmar eliminación" : "Eliminar"}</button>}</div><div style={{ display: "flex", gap: 8 }}><button type="button" className="btn" id="cancel" onClick={app.cerrar}>Cancelar</button><button className="btn primary" type="submit">Guardar</button></div></div></form></div>;
}

function Concepto({ k, l, e, r }: { k: string; l: string; e?: string | number; r?: string | number }) {
  return <><span>{l}</span><input type="number" min="0" step="any" id={"pe-" + k} defaultValue={e ?? ""} aria-label={l + " estimado"} /><input type="number" min="0" step="any" id={"pr-" + k} defaultValue={r ?? ""} aria-label={l + " real"} /></>;
}
