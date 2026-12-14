"use client";
import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ACTIVE, BANDERAS, CATS, CRM_CAMPOS, ESTADOS_MX, INDUSTRIAS, MOTIVOS, OTRA, SOURCES, STAGES, USUARIO, ZONAS } from "@/lib/constantes";
import { daysSince, fmtDY, fmtFH, fmtMes, fmtMXN, fmtMXNk, num, pd, sumMonto, thisMonth, today, unicos } from "@/lib/formato";
import {
  bloq, catAuto, catDe, esPrio, fechaCompra, histDe, mesesOpc, porFechaAsc, prioMes, sellersOf, serieDe, stageName, status, ventanaOpc, zonaAuto, zonaDe,
} from "@/lib/modelo";
import type { Diagnostico, Movimiento, Oportunidad, Visita } from "@/lib/tipos";
import { useApp } from "./contexto";
import CrmFicha from "./CrmFicha";
import { Avatar, InsigniaLtv, Nombre, Pill, PillEtapa, type Opc } from "./ui";

type Registro = Partial<Oportunidad>;

export function Campo({ l, id, val, type = "text", extra = "" }: { l: string; id: string; val?: string | number; type?: string; extra?: string }) {
  return <label className={"f " + extra}>{l}<input id={id} type={type} defaultValue={val ?? ""} {...(type === "number" ? { min: 0, step: "any" } : {})} /></label>;
}
export function Selector({ l, id, opts, val, extra = "", onChange }: { l: ReactNode; id: string; opts: (string | Opc)[]; val?: string; extra?: string; onChange?: () => void }) {
  return <label className={"f " + extra}>{l}<select id={id} defaultValue={val} onChange={onChange}>{opts.map(o => typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.v} value={o.v}>{o.l}</option>)}</select></label>;
}

/** Lista con las opciones estándar + los valores que ya existen en la base + "Otra (especificar)". */
function SelOtra({ l, id, base, existentes, val, onInput }: { l: string; id: string; base: string[]; existentes: (string | undefined)[]; val?: string; onInput?: () => void }) {
  const set = unicos(base.concat(existentes.filter((x): x is string => !!x && x.length <= 32))).sort((a, b) => a.localeCompare(b, "es"));
  const v = (val || "").trim(), conocido = !v || set.includes(v);
  const [otra, setOtra] = useState(!conocido);
  const caja = useRef<HTMLInputElement>(null);
  return <label className="f ">{l}<select id={id} data-otra={id + "-otra"} defaultValue={conocido ? v : OTRA} onInput={onInput}
    onChange={e => { const si = e.target.value === OTRA; setOtra(si); if (si) requestAnimationFrame(() => caja.current?.focus()); }}>
    <option value="">—</option>{set.map(o => <option key={o}>{o}</option>)}<option value={OTRA}>Otra (especificar)</option></select>
    <input id={id + "-otra"} ref={caja} placeholder="Escribe la opción" defaultValue={conocido ? "" : v} hidden={!otra} /></label>;
}

const TIPOS_MOV: Record<string, string> = { comentario: "Comentario", estatus: "Cambio de estatus", fecha: "Fecha compromiso", asesor: "Cambio de asesor", migrado: "Captura previa" };

function Origen({ r, k }: { r: Registro; k: string }) {
  if (bloq(r, k)) return <span className="src crm">CRM</span>;
  return (r as Record<string, unknown>)[k] ? <span className="src man">Manual</span> : null;
}

export default function FichaCliente({ registro, preset }: { registro?: Oportunidad | null; preset?: Registro }) {
  const app = useApp();
  // foto de los datos al abrir: lo que guarden otras personas no mueve lo que se está capturando
  const [m] = useState(app.m);
  const [nuevoBase] = useState<Registro>(() => preset || { etapa: "1", tipo: "Nuevo", fuente: "Por definir", viaje: app.viajeFoco });
  const isNew = !registro, r: Registro = registro || nuevoBase, { rows } = m;

  const [banderas, setBanderas] = useState<string[]>(Array.isArray(r.banderas) ? r.banderas.filter(b => BANDERAS.includes(b)) : []);
  const [referido, setReferido] = useState(!!r.referido), [reactivado, setReactivado] = useState(!!r.reactivado);
  const [error, setError] = useState(""), [armado, setArmado] = useState(false);
  const form = useRef<HTMLFormElement>(null), ocupado = useRef(false);
  const tocado = useRef({ zona: !!r.zona, cat: !!r.categoria });
  useEffect(() => { form.current?.querySelector<HTMLInputElement>("#i-cliente")?.focus(); }, []);

  const campo = (id: string) => form.current!.querySelector<HTMLInputElement>("#" + id)!;
  const v = (id: string) => campo(id).value.trim();
  const valOtra = (id: string) => (campo(id).value === OTRA ? v(id + "-otra") : campo(id).value);

  // zona y categoría se sugieren solas mientras no se corrijan a mano
  const sugerirZona = () => { if (!tocado.current.zona) campo("i-zona").value = zonaAuto({ viaje: campo("i-viaje").value, ciudad: campo("i-ciudad").value, region: valOtra("i-region") }); };
  const sugerirCat = () => { if (!tocado.current.cat) campo("i-cat").value = catAuto({ equipos: campo("i-equipos").value }); };

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (ocupado.current) return;
    const data: Registro = {
      cliente: v("i-cliente"), contacto: v("i-contacto"), tel: v("i-tel"), viaje: v("i-viaje"), ciudad: v("i-ciudad"), region: valOtra("i-region"),
      industria: valOtra("i-industria"), tipo: v("i-tipo"), equipos: v("i-equipos"), unidades: num(v("i-unidades")), fuente: v("i-fuente"),
      opciones: num(v("i-opciones")), notas: v("i-notas"), temperatura: v("i-temp"), ventana: v("i-ventana"), ventanaPeriodo: v("i-vperiodo"), presupuesto: v("i-presu"),
      prioridadMes: v("i-prio"), prioridadOct: false,
      banderas: BANDERAS.filter(b => banderas.includes(b)), referido, reactivado,
      zona: v("i-zona"), categoria: v("i-cat"), mesCierre: v("i-mescierre"), embajador: v("i-emb"),
    };
    // los campos que vienen del CRM no se sobrescriben desde la ficha
    const seg: Record<string, string | number> = { asesor: v("i-asesor"), etapa: v("i-etapa"), fechaSiguientePaso: v("i-fecha"), monto: num(v("i-monto")), siguientePaso: v("i-paso"), motivoPerdida: v("i-motivo") };
    Object.assign(data, Object.fromEntries(CRM_CAMPOS.filter(k => !bloq(r, k)).map(k => [k, seg[k]])));
    if (!data.cliente || !data.viaje) return setError("Captura al menos el cliente y el viaje.");
    if (!bloq(r, "etapa") && data.etapa === "1" && data.asesor) data.etapa = "2";
    if ((data.etapa || r.etapa) === "W" && !data.mesCierre) data.mesCierre = thisMonth();

    // historial: cada cambio del seguimiento queda registrado con autor, fecha y origen
    const now = new Date().toISOString(), ent = (tipo: string, texto: string): Movimiento => ({ tipo, origen: "Manual", autor: USUARIO, fecha: now, texto });
    const h = isNew ? [] : histDe(r), cambio = (k: keyof Oportunidad) => k in data && (data[k] || "") !== (r[k] || "");
    const fechaTxt = (f?: string) => (f ? fmtDY(f) : "sin fecha");
    if (!isNew) {
      if ("etapa" in data && data.etapa !== r.etapa) h.push(ent("estatus", `Etapa: ${stageName(r.etapa)} → ${stageName(data.etapa)}`));
      if (cambio("fechaSiguientePaso")) h.push(ent("fecha", `Fecha compromiso: ${fechaTxt(r.fechaSiguientePaso)} → ${fechaTxt(data.fechaSiguientePaso)}`));
      if (cambio("asesor")) h.push(ent("asesor", `Asesor: ${r.asesor || "sin asignar"} → ${data.asesor || "sin asignar"}`));
      if (cambio("siguientePaso") && data.siguientePaso) h.push(ent("comentario", "Siguiente paso: " + data.siguientePaso));
    }
    const com = v("i-coment");
    if (com) h.push(ent("comentario", com));
    if (h.length) data.historial = porFechaAsc(h);
    if (isNew || ("etapa" in data && data.etapa !== r.etapa)) data.etapaDesde = now;

    ocupado.current = true;
    if (registro) { if (await app.guardarFila(registro.id, data)) app.cerrar(); }
    else {
      data.creado = now; data.actualizado = now;
      if (r.ficha) data.ficha = r.ficha;
      try { await app.agregar("oportunidades", data); app.toast("Cliente agregado"); app.cerrar(); } catch (err) { app.fallo(err); }
    }
    ocupado.current = false;
  }

  async function eliminar() {
    if (!armado) return setArmado(true);
    try { await app.eliminar("oportunidades", registro!.id); app.toast("Registro eliminado"); app.cerrar(); } catch (err) { app.fallo(err); }
  }

  const advs = unicos(rows.map(x => x.asesor).concat(r.asesor).filter((a): a is string => !!a)).sort((a, b) => a.localeCompare(b, "es"));
  const embs = unicos(rows.map(x => x.embajador).filter((a): a is string => !!a));
  const fx = m.fichaFor(r), hist = histDe(r), st = status(r as Oportunidad);
  const compromiso = pd(r.fechaSiguientePaso);
  const venc = ACTIVE.has(r.etapa || "") && compromiso && compromiso < today() ? Math.round((today().getTime() - compromiso.getTime()) / 864e5) : 0;
  const enEtapa = r.etapaDesde ? daysSince(r.etapaDesde) : null;
  const pospuesta = (r.historial || []).filter(h => h.tipo === "fecha").length;
  const tipoTxt = r.tipo === "Existente" ? "LTV · Existente" : r.tipo === "Nuevo" ? "CAC · Nuevo" : r.tipo || "";
  const ventanas = ventanaOpc(), pm = prioMes(r), emb = r.embajador ? m.asesorInfo(r.embajador) : null;
  const L = (k: string) => bloq(r, k);

  return <div className="drawer" id="drw" onClick={e => { if (e.target === e.currentTarget) app.cerrar(); }}><form id="frm" className="ficha2" noValidate ref={form} onSubmit={guardar}>
    <div><div className="eyebrow">{isNew ? "Nuevo registro" : [r.viaje, fx ? "Visita #" + fx.v.n : "", r.industria].filter(Boolean).join(" · ")}</div><h3>{isNew && !preset ? "Agregar cliente" : r.cliente}</h3>
      {isNew && preset && <p className="note">Esta visita aún no está en el pipeline. Revisa los datos y guarda para agregarla.</p>}
      {!isNew && <div className="pills">{r.etapa && <PillEtapa k={r.etapa} />}{r.temperatura && <Pill>{r.temperatura}</Pill>}{tipoTxt && <Pill>{tipoTxt}</Pill>}<Pill>Zona {zonaDe(r as Oportunidad)}</Pill>{num(r.monto) > 0 && <Pill>{fmtMXNk(num(r.monto))} MXN</Pill>}{r.asesor && <Pill>{r.asesor}</Pill>}{st && st.lvl !== "ok" && <Pill c={st.lvl}>{st.txt}</Pill>}{esPrio(r) && <Pill c="warn">Prioridad {fmtMes(pm)}</Pill>}</div>}
    </div>
    {fx && <DelDiagnostico {...fx} />}

    <section className="fsec"><h4>1 · Información clave del cliente <i className="own"><Avatar n={USUARIO} />Captura de&nbsp;<Nombre n={USUARIO} /></i></h4>
      <div className="fgrid">
        <Campo l="Cliente *" id="i-cliente" val={r.cliente} extra="full" />
        <label className="f full">Viaje *<input id="i-viaje" list="dl-trips" defaultValue={r.viaje || ""} onInput={sugerirZona} /></label>
        <Selector l="Tipo de cliente" id="i-tipo" opts={[{ v: "Nuevo", l: "Nuevo (CAC)" }, { v: "Existente", l: "Existente (LTV)" }, { v: "Potencial", l: "Potencial" }]} val={r.tipo} />
        <Selector l="Temperatura" id="i-temp" opts={[{ v: "", l: "—" }, "Caliente", "Tibio", "Frío", "Postventa"]} val={r.temperatura || ""} />
        <SelOtra l="Industria" id="i-industria" base={INDUSTRIAS} existentes={rows.map(x => x.industria)} val={r.industria} />
        <Selector l="Zona" id="i-zona" opts={ZONAS.map(z => ({ v: z, l: "Zona " + z }))} val={r.zona || zonaAuto(r)} onChange={() => { tocado.current.zona = true; }} />
        <Selector l="Categoría del equipo" id="i-cat" opts={[{ v: "", l: "Sin categoría" }, ...CATS.map(c => ({ v: c, l: c }))]} val={r.categoria || catAuto(r)} onChange={() => { tocado.current.cat = true; }} />
        <Campo l="Unidades (#)" id="i-unidades" val={r.unidades} type="number" />
        <label className="f full">Equipo solicitado · detalle<textarea id="i-equipos" rows={2} defaultValue={r.equipos || ""} onInput={sugerirCat} /></label>
        <Campo l="Presupuesto declarado" id="i-presu" val={r.presupuesto} extra="full" />
        <Selector l="Origen del equipo" id="i-fuente" opts={SOURCES} val={r.fuente} />
        <Selector l="Ventana de compra" id="i-vperiodo" opts={ventanas.concat(r.ventanaPeriodo && !ventanas.some(o => o.v === r.ventanaPeriodo) ? [{ v: r.ventanaPeriodo, l: r.ventanaPeriodo }] : [])} val={r.ventanaPeriodo || ""} />
        <Campo l="Detalle de la ventana" id="i-ventana" val={r.ventana} extra="full" />
        <Selector l="Prioridad del mes" id="i-prio" opts={[{ v: "", l: "Sin prioridad" }, ...(pm && pm < thisMonth() ? [{ v: pm, l: fmtMes(pm) + " (vencida)" }] : []), ...mesesOpc(thisMonth(), 6)]} val={pm} />
        <div className="f full"><span className="flab">Banderas</span><div className="chips" id="i-band">
          {BANDERAS.map(b => { const on = banderas.includes(b); return <button type="button" className={"chip" + (on ? " on" : "")} key={b} data-v={b} aria-pressed={on} onClick={() => setBanderas(on ? banderas.filter(x => x !== b) : [...banderas, b])}>{b}</button>; })}
          <button type="button" className={"chip" + (referido ? " on" : "")} data-k="referido" aria-pressed={referido} onClick={() => setReferido(!referido)}>Referido</button><button type="button" className={"chip" + (reactivado ? " on" : "")} data-k="reactivado" aria-pressed={reactivado} onClick={() => setReactivado(!reactivado)}>Reactivado</button></div></div>
        <label className="f">Embajador {emb && <span className="emb-av"><Avatar n={r.embajador} />{emb.nombre}</span>}<input id="i-emb" list="dl-emb" defaultValue={r.embajador || ""} /></label>
        <Campo l="Mes de cierre (si ya se vendió)" id="i-mescierre" val={r.mesCierre} type="month" />
        <label className="f full">Nota estratégica<textarea id="i-notas" rows={3} defaultValue={r.notas || ""} /></label>
        <Campo l="Contacto" id="i-contacto" val={r.contacto} />
        <Campo l="Teléfono / correo" id="i-tel" val={r.tel} />
        {!isNew && <Contactos {...m.contactosDe(r)} />}
        <SelOtra l="Estado" id="i-region" base={ESTADOS_MX} existentes={rows.map(x => x.region)} val={r.region} onInput={sugerirZona} />
        <label className="f ">Ciudad<input id="i-ciudad" type="text" defaultValue={r.ciudad ?? ""} onInput={sugerirZona} /></label>
      </div></section>

    {registro && <Compras r={registro} grupo={m.grupoDe(registro)} compras={m.comprasDe(registro)} />}

    <section className="fsec"><h4>2 · Seguimiento del asesor <i className="crm-t">CRM primero · respaldo manual</i></h4>
      {!isNew && <div className="fkpis"><div className={venc ? "bad" : ""}><b>{venc}</b><span>días de vencida la fecha compromiso</span></div><div><b>{enEtapa ?? "—"}</b><span>días en la etapa actual</span></div><div><b>{pospuesta}</b><span>veces pospuesta la fecha</span></div></div>}
      <div className="fgrid">
        <label className="f">Asesor <Origen r={r} k="asesor" /><select id="i-asesor" disabled={L("asesor")} defaultValue={r.asesor || ""}><option value="">Sin asignar</option>{advs.map(a => <option key={a}>{a}</option>)}</select></label>
        <label className="f">Etapa <Origen r={r} k="etapa" /><select id="i-etapa" disabled={L("etapa")} defaultValue={r.etapa}>{STAGES.map(s => <option key={s.k} value={s.k}>{s.n}</option>)}</select></label>
        <label className="f">Fecha compromiso <Origen r={r} k="fechaSiguientePaso" /><input id="i-fecha" type="date" defaultValue={r.fechaSiguientePaso || ""} disabled={L("fechaSiguientePaso")} /></label>
        <label className="f">Monto cotizado MXN <Origen r={r} k="monto" /><input id="i-monto" type="number" min="0" step="any" defaultValue={r.monto || ""} disabled={L("monto")} /></label>
        <label className="f full">Siguiente paso <Origen r={r} k="siguientePaso" /><input id="i-paso" defaultValue={r.siguientePaso || ""} disabled={L("siguientePaso")} /></label>
        <Campo l="Opciones enviadas (#)" id="i-opciones" val={r.opciones} type="number" />
        <label className="f">Motivo de pérdida <Origen r={r} k="motivoPerdida" /><select id="i-motivo" disabled={L("motivoPerdida")} defaultValue={r.motivoPerdida || ""}>{MOTIVOS.concat(r.motivoPerdida && !MOTIVOS.includes(r.motivoPerdida) ? [r.motivoPerdida] : []).map(x => <option key={x} value={x}>{x || "—"}</option>)}</select></label>
      </div>
      <p className="note">Cuando el CRM traiga el dato, el campo se bloquea y muestra <span className="src crm">CRM</span>. Si el CRM lo deja vacío, lo capturas tú y queda como <span className="src man">Manual</span>; si después llega del CRM, el dato del CRM lo reemplaza y tu captura queda en el historial.</p>
    </section>

    {registro && <CrmFicha registro={registro} />}

    <section className="fsec"><h4>3 · Historial cronológico <i>más reciente primero</i></h4>
      <label className="f full">Agregar comentario al historial<textarea id="i-coment" rows={2} placeholder="Se guarda con tu nombre, fecha y hora" /></label>
      {hist.length ? <ul className="tline">{hist.map((h, i) => <li className={"t-" + (h.tipo || "comentario")} key={i}><div className="tmeta">{h.autor && !/^sin autor/i.test(h.autor) && <Avatar n={h.autor} />}{TIPOS_MOV[h.tipo || ""] || "Nota"} · {h.autor ? <Nombre n={h.autor} /> : "sin autor"} · {fmtFH(h.fecha)} · {h.origen || "Manual"}</div><div>{h.texto || ""}</div></li>)}</ul>
        : <p className="note">Aún no hay movimientos. Aquí aparecerán los comentarios y cambios de estatus del CRM y los tuyos.</p>}
    </section>

    <datalist id="dl-trips">{m.allTripNames().map(n => <option key={n} value={n} />)}</datalist>
    <datalist id="dl-emb">{embs.map(n => <option key={n} value={n} />)}</datalist>
    <p className="note" id="frm-err" hidden={!error}>{error}</p>
    <div className="f-acts"><div>{!isNew && <button type="button" className="btn danger" id="del" onClick={eliminar}>{armado ? "Confirmar eliminación" : "Eliminar"}</button>}</div>
      <div style={{ display: "flex", gap: 8 }}><button type="button" className="btn" id="cancel" onClick={app.cerrar}>Cancelar</button><button type="submit" className="btn primary">Guardar</button></div></div>
  </form></div>;
}

function DelDiagnostico({ d, v }: { d: Diagnostico; v: Visita }) {
  const { setDiagSel, cerrar, ir } = useApp();
  const src = d.sourcing.filter(s => s.n === v.n);
  return <div className="ficha"><div className="eyebrow">Del diagnóstico · {d.viaje} · visita #{v.n}</div>
    <dl><dt>Clasificación</dt><dd><InsigniaLtv t={v.ltvcac} /> {v.categoria}</dd>
      <dt>Necesidad</dt><dd>{v.equipos}</dd>
      <dt>Presupuesto</dt><dd>{v.presupuesto || "—"}</dd>
      <dt>Ventana</dt><dd>{v.ventana || "—"}</dd>
      {!!v.alertas?.length && <><dt>Alertas</dt><dd>{v.alertas.map((a, i) => <Fragment key={a}>{i > 0 && " "}<Pill c="warn">{a}</Pill></Fragment>)}</dd></>}
      {src.length > 0 && <><dt>Sourcing</dt><dd>{src.map((s, i) => <div key={i}><b>{s.prioridad}</b> · {s.equipo} <span className="note">{s.spec}</span></div>)}</dd></>}
      <dt>Nota</dt><dd>{v.nota || "—"}</dd></dl>
    <div><button type="button" className="btn sm" onClick={() => { setDiagSel(d.viaje); cerrar(); ir("diag"); }}>Ver diagnóstico completo →</button></div></div>;
}

type Dato = { v: string; src?: string };
function Contactos({ tels, mails, noms }: { tels: Dato[]; mails: Dato[]; noms: string[] }) {
  if (!tels.length && !mails.length && !noms.length) return null;
  const item = (ico: string) => function Renglon(o: Dato) { return <li key={ico + o.v}><span className="ct-ico">{ico}</span><span className="ct-v">{o.v}</span>{o.src && <span className="note">{o.src}</span>}</li>; };
  return <div className="f full ct-box"><span className="flab">Teléfonos y correos registrados del cliente</span><ul className="ct-list">{tels.map(item("Tel."))}{mails.map(item("Correo"))}{noms.map(n => ({ v: n })).map(item("Contacto"))}</ul></div>;
}

function Compras({ r, grupo, compras }: { r: Oportunidad; grupo: Oportunidad[]; compras: Oportunidad[] }) {
  const { abrirCliente } = useApp();
  const otras = grupo.filter(x => x.id !== r.id && x.etapa !== "W");
  if (grupo.length < 2 && r.etapa !== "W") return null;
  const tot = sumMonto(compras), n = compras.length;
  return <section className="fsec"><h4>Historial de compras del cliente <i className="own">{n} {n === 1 ? "compra" : "compras"} · {fmtMXN(tot)} MXN</i></h4>
    {n ? <div className="tbl-wrap"><table className="hc-tbl"><thead><tr><th>Fecha</th><th>Equipo y características</th><th>Asesor</th><th className="r">Monto MXN</th></tr></thead><tbody>
      {compras.map(x => {
        const se = serieDe(x), eq = (x.equipos || "").trim();
        return <tr className={x.id === r.id ? "hc-sel" : undefined} key={x.id}><td className="num">{fmtMes(fechaCompra(x))}</td>
          <td><b>{!eq || /^(s\/e|por especificar)/i.test(eq) ? "Equipo por especificar" : eq}</b><div className="note">{[catDe(x), se ? "Serie " + se : "", x.fuente && x.fuente !== "Por definir" ? x.fuente : "", x.viaje].filter(Boolean).join(" · ")}</div></td>
          <td><span className="team">{sellersOf(x).map(a => <span className="tm" key={a}><Avatar n={a} />{a}</span>)}</span></td>
          <td className="r num"><b>{fmtMXN(num(x.monto))}</b>{x.id !== r.id && <div><button type="button" className="btn sm" onClick={() => abrirCliente(x)}>Abrir</button></div>}</td></tr>;
      })}
      <tr className="hc-tot"><td>Total</td><td>{n} {n === 1 ? "equipo" : "equipos"}</td><td></td><td className="r num">{fmtMXN(tot)}</td></tr></tbody></table></div>
      : <p className="note">Este cliente aún no tiene compras registradas.</p>}
    {otras.length > 0 && <div className="hc-otras"><span className="flab">Otros registros de este cliente</span>{otras.map(x => <button type="button" className="hc-op" key={x.id} onClick={() => abrirCliente(x)}><PillEtapa k={x.etapa} /> {x.viaje || ""}{x.equipos ? ` · ${x.equipos.slice(0, 60)}` : ""}</button>)}</div>}
  </section>;
}
