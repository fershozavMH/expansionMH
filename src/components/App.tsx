"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ALL, VIEWS } from "@/lib/constantes";
import { filasDeCSV, textoCSV } from "@/lib/csv";
import { crearModelo } from "@/lib/modelo";
import type { Configuracion, Datos, Diagnostico as Diag, Oportunidad, Viaje } from "@/lib/tipos";
import Comparativo from "./Comparativo";
import { Contexto, type Acciones, type Coleccion } from "./contexto";
import Diagnostico from "./Diagnostico";
import Encabezado from "./Encabezado";
import FichaCliente from "./FichaCliente";
import FichaViaje from "./FichaViaje";
import MetaAsesor from "./MetaAsesor";
import Pipeline from "./Pipeline";
import Planeacion from "./Planeacion";
import Tablero from "./Tablero";
import { DatoRechazado, SIN_SESION, useDatos } from "./useDatos";
import Ventas from "./Ventas";
import Viajes from "./Viajes";

const Vistas = { dash: memo(Tablero), pipe: memo(Pipeline), trips: memo(Viajes), plan: memo(Planeacion), diag: memo(Diagnostico), ventas: memo(Ventas), comp: memo(Comparativo), meta: memo(MetaAsesor) };

type Ficha = { k: number } & ({ tipo: "cliente"; r?: Oportunidad | null; preset?: Partial<Oportunidad> } | { tipo: "viaje"; t: Partial<Viaje> });

function vistaInicial() {
  const hash = (window.location.hash || "").slice(1);
  if (VIEWS.includes(hash)) return hash;
  try { const g = localStorage.getItem("mh-tab"); if (g && VIEWS.includes(g)) return g; } catch { /* navegador sin almacenamiento */ }
  return "dash";
}

function descargar(nombre: string, texto: string, tipo: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

const VACIO: Datos = { rev: 0, oportunidades: [], viajes: [] };

export default function App({ cfg, usuario }: { cfg: Configuracion; usuario: string }) {
  const [ficha, setFicha] = useState<Ficha | null>(null), numFicha = useRef(0);
  const fichaAbierta = useRef(false);
  useEffect(() => { fichaAbierta.current = !!ficha; }, [ficha]);

  // avisos
  const [aviso, setAviso] = useState(""), [avisoVisible, setAvisoVisible] = useState(false), reloj = useRef(0);
  const toast = useCallback((msg: string) => {
    setAviso(msg); setAvisoVisible(true);
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => setAvisoVisible(false), 3200);
  }, []);
  const sesionVencida = useCallback(() => {
    // con una ficha abierta no se saca a la persona: perdería lo que está capturando
    if (fichaAbierta.current) toast("Tu sesión terminó. Copia lo que estés capturando y vuelve a entrar.");
    else window.location.replace("/entrar");
  }, [toast]);

  const { datos, offline, llamar, leer } = useDatos(sesionVencida);
  const m = useMemo(() => crearModelo(datos || VACIO, cfg, !!datos), [datos, cfg]);

  const [vista, setVista] = useState(vistaInicial);
  const ir = useCallback((v: string) => { setVista(v); try { localStorage.setItem("mh-tab", v); } catch { /* sin almacenamiento */ } }, []);

  const [focoElegido, setViajeFoco] = useState(""), [filtroViaje, setFiltroViaje] = useState(""), [diagSel, setDiagSel] = useState(ALL);
  // como en la app original, el tablero abre con el primer viaje en orden alfabético
  const viajeFoco = m.nombresFoco.includes(focoElegido) ? focoElegido : m.nombresFoco.toSorted((a, b) => a.localeCompare(b))[0] || "";

  const cerrar = useCallback(() => setFicha(null), []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [cerrar]);

  const csv = useRef<HTMLInputElement>(null), json = useRef<HTMLInputElement>(null);

  const acciones = useMemo<Acciones>(() => {
    const ruta = (col: Coleccion, id: string) => `${col}/${encodeURIComponent(id)}`;
    const abrirCliente: Acciones["abrirCliente"] = (r, preset) => setFicha({ tipo: "cliente", r, preset, k: ++numFicha.current });
    const fallo = (e: unknown) => {
      console.error(e);
      if (e instanceof Error && e.message === SIN_SESION) sesionVencida();
      else if (e instanceof DatoRechazado) toast(e.message);
      else toast("No se pudo guardar: revisa tu conexión a internet e intenta de nuevo.");
    };
    const agregarVarios: Acciones["agregarVarios"] = async (col, list) => { const r = await llamar("POST", col, list); await leer(); return (r as { ids: string[] }).ids.length; };
    const agregar: Acciones["agregar"] = async (col, d) => { await llamar("POST", col, d); await leer(); };
    const hoy = () => new Date().toISOString().slice(0, 10);
    return {
      m, offline, viajeFoco, setViajeFoco, filtroViaje, setFiltroViaje, diagSel, setDiagSel, ir, toast, fallo, cerrar, abrirCliente, agregar, agregarVarios,
      abrirViaje: (t = {}) => setFicha({ tipo: "viaje", t, k: ++numFicha.current }),
      abrirVisita(ref) {
        const f = m.visitByRef(ref);
        if (!f) return;
        const row = m.rowForVisit(f.d, f.v);
        abrirCliente(row || null, row ? undefined : m.visitToRow(f.d, f.v));
      },
      async guardarFila(id, cambio, silencioso) {
        try {
          await llamar("PATCH", ruta("oportunidades", id), { ...cambio, actualizado: new Date().toISOString() });
          await leer();
          toast(silencioso ? "Etapa actualizada" : "Cambios guardados");
          return true;
        } catch (e) { fallo(e); return false; }
      },
      async actualizar(cambios) {
        for (const c of cambios) await llamar("PATCH", ruta(c.col, c.id), c.datos);
        if (cambios.length) await leer();
      },
      async eliminar(col, id) { await llamar("DELETE", ruta(col, id)); await leer(); },
      async cargarDiagnostico(d?: Diag) {
        if (!d) return;
        const list = d.visitas.filter(v => !m.rowForVisit(d, v)).map(v => m.visitToRow(d, v));
        try {
          if (!m.trips.some(t => t.nombre === d.viaje)) await agregar("viajes", { nombre: d.viaje, region: d.region || "", fechaInicio: d.fechaInicio || "", fechaFin: d.fechaFin || "" });
          if (list.length) await agregarVarios("oportunidades", list);
          toast(list.length ? `${list.length} visitas cargadas a “${d.viaje}”` : "Todas las visitas ya estaban en el pipeline");
        } catch (e) { fallo(e); }
      },
      async accion(a) {
        if (a === "importar") csv.current?.click();
        else if (a === "restaurar") json.current?.click();
        else if (a === "plantilla") descargar("plantilla_pipeline_expansion.csv", textoCSV([]), "text/csv;charset=utf-8");
        else if (a === "exportar") descargar(`pipeline_expansion_${hoy()}.csv`, textoCSV(m.rows), "text/csv;charset=utf-8");
        else {
          try {
            const { oportunidades, viajes } = (await llamar("GET", "data")) as Datos;
            descargar(`respaldo_pipeline_${hoy()}.json`, JSON.stringify({ app: "pipeline-expansion-mh", version: 1, exportado: new Date().toISOString(), oportunidades, viajes }, null, 2), "application/json");
          } catch { toast("No se pudo generar el respaldo."); }
        }
      },
    };
  }, [m, offline, viajeFoco, filtroViaje, diagSel, ir, toast, cerrar, llamar, leer, sesionVencida]);

  async function importarCSV(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    const texto = await f?.text();
    e.target.value = "";
    if (texto === undefined) return;
    const list = filasDeCSV(texto);
    if (!list) return toast("El archivo no tiene renglones.");
    if (!list.length) return toast("No se encontraron renglones con columna “Cliente”.");
    try { toast(`${await acciones.agregarVarios("oportunidades", list)} registros importados`); } catch (err) { acciones.fallo(err); }
  }
  async function restaurarJSON(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    const texto = await f?.text();
    e.target.value = "";
    if (texto === undefined) return;
    let s: Datos;
    try { s = JSON.parse(texto); } catch { return toast("El archivo no es un respaldo válido."); }
    if (!s || !Array.isArray(s.oportunidades)) return toast("El archivo no es un respaldo del Pipeline.");
    const viajes = s.viajes || [];
    if (!confirm(`Se reemplazarán los datos actuales (${m.rows.length} registros) por los del respaldo (${s.oportunidades.length} registros, ${viajes.length} viajes). ¿Continuar?`)) return;
    try { await llamar("PUT", "data", { oportunidades: s.oportunidades, viajes }); await leer(); toast("Respaldo restaurado"); } catch (err) { acciones.fallo(err); }
  }

  return <Contexto value={acciones}>
    <Encabezado vista={vista} ir={ir} fondo={cfg.fondo} conectado={!!datos} usuario={usuario} />
    <main className="wrap">
      <Vistas.dash oculta={vista !== "dash"} />
      <Vistas.pipe oculta={vista !== "pipe"} />
      <Vistas.trips oculta={vista !== "trips"} />
      <Vistas.plan oculta={vista !== "plan"} />
      <Vistas.diag oculta={vista !== "diag"} />
      <Vistas.ventas anio="2026" oculta={vista !== "r26"} />
      <Vistas.ventas anio="2025" oculta={vista !== "r25"} />
      <Vistas.comp oculta={vista !== "comp"} />
      <Vistas.meta oculta={vista !== "meta"} />
    </main>
    <input type="file" id="csv-file" accept=".csv,text/csv" hidden ref={csv} onChange={importarCSV} />
    <input type="file" id="json-file" accept=".json,application/json" hidden ref={json} onChange={restaurarJSON} />
    <div id="drawer-host">{ficha && (ficha.tipo === "cliente" ? <FichaCliente key={ficha.k} registro={ficha.r} preset={ficha.preset} /> : <FichaViaje key={ficha.k} viaje={ficha.t} />)}</div>
    <div className="toast" id="toast" role="status" hidden={!avisoVisible}>{aviso}</div>
  </Contexto>;
}
