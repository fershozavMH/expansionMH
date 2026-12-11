"use client";
import { useEffect, useRef, useState } from "react";
import type { Fondo as TFondo } from "@/lib/tipos";

/* eslint-disable @next/next/no-img-element -- logotipos e imágenes ya optimizados */
const PESTANAS = [["dash", "Tablero"], ["pipe", "Pipeline"], ["trips", "Viajes"], ["plan", "Planeación"], ["diag", "Diagnóstico"], ["r26", "Ventas 2026"], ["r25", "Ventas 2025"], ["comp", "Comparativo"], ["meta", "Meta por asesor"]];

export default function Encabezado({ vista, ir, fondo, conectado, usuario }: { vista: string; ir: (v: string) => void; fondo: TFondo; conectado: boolean; usuario: string }) {
  const { boton, capas } = useFondo(fondo);
  const [oscuro, setOscuro] = useState(() => document.documentElement.dataset.theme !== "light");
  const tema = oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro", salirTxt = `Cerrar sesión de ${usuario}`;

  function cambiarTema() {
    const t = oscuro ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("mh-tema", t); } catch { /* sin almacenamiento */ }
    setOscuro(!oscuro);
  }
  async function salir() {
    try { await fetch("/api/sesion", { method: "DELETE" }); } finally { window.location.replace("/entrar"); }
  }

  return <>
    {capas}
    <header className="top"><div className="wrap">
      <div className="brand"><div className="orbit" role="img" aria-label="Machinery Hunters"><i className="o1" /><i className="o2" /><i className="o3" /><img src="/img/logo-mh-icono.png" alt="" width="128" height="128" /></div><div className="brand-txt"><h1 className="wordmark" aria-label="Pipeline de Xpansión · Machinery Hunters"><span className="wm-a">Pipeline de</span><img className="brand-logo logo-oscuro" src="/img/xpansion-logo-o-oscuro.svg" alt="" width="1262" height="338" /><img className="brand-logo logo-claro" src="/img/xpansion-logo-o-claro.svg" alt="" width="1262" height="338" /></h1><span id="stamp">{conectado ? "Base compartida (servidor)" : "Seguimiento de visitas"}</span></div></div>
      <nav className="tabs" role="tablist">
        {PESTANAS.map(([k, l]) => <button role="tab" id={"tab-" + k} aria-selected={vista === k} data-v={k} key={k} onClick={() => ir(k)}>{l}</button>)}
      </nav>
      {boton}
      <button type="button" className="theme-btn" id="theme-btn" title={tema} aria-label={tema} onClick={cambiarTema}>{oscuro ? "☀" : "☾"}</button>
      <button type="button" className="theme-btn" id="salir-btn" title={salirTxt} aria-label={salirTxt} onClick={salir}>⏻</button>
    </div></header>
  </>;
}

/** Fondo animado: video corporativo o, si no carga, carrusel de fotos de las áreas, difuminado y detrás de todo. */
function useFondo(F: TFondo) {
  const fotos = F.fotos.filter(f => f.img);
  const [modo, setModo] = useState<"video" | "fotos">(F.video ? "video" : "fotos");
  const [pausa, setPausa] = useState(() => {
    try { const g = localStorage.getItem("mh-fondo"); if (g) return g === "pausa"; } catch { /* sin almacenamiento */ }
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [vuelta, setVuelta] = useState(0), [oculto, setOculto] = useState(() => document.hidden);
  const vid = useRef<HTMLVideoElement>(null);
  const hay = !!F.video || fotos.length > 0, total = fotos.length;

  useEffect(() => { if (hay) document.documentElement.classList.add("con-fondo"); }, [hay]);
  useEffect(() => {
    const cambio = () => setOculto(document.hidden);
    document.addEventListener("visibilitychange", cambio);
    return () => document.removeEventListener("visibilitychange", cambio);
  }, []);
  useEffect(() => {
    if (modo === "video") {
      if (pausa || oculto) vid.current?.pause(); else vid.current?.play().catch(() => {});
    } else if (!pausa && !oculto && total) {
      const t = setInterval(() => setVuelta(v => v + 1), Math.max(1, F.segundos || 6) * 1000);
      return () => clearInterval(t);
    }
  }, [modo, pausa, oculto, total, F.segundos]);

  function alternar() {
    try { localStorage.setItem("mh-fondo", pausa ? "auto" : "pausa"); } catch { /* sin almacenamiento */ }
    setPausa(!pausa);
  }

  const enFotos = modo === "fotos" && total > 0, cara = vuelta % 2, foto = fotos[vuelta % (total || 1)];
  const capa = (n: number) => {
    const k = n === cara ? vuelta : vuelta - 1; // la otra capa conserva la foto anterior mientras se desvanece
    const img = enFotos && k >= 0 ? fotos[k % total].img : "";
    return <div className={"bg-slide" + (enFotos && n === cara ? " on" : "")} style={img ? { backgroundImage: `url("/${img}")` } : undefined} />;
  };
  const texto = pausa ? "Reanudar fondo animado" : "Pausar fondo animado";
  return {
    capas: <div id="bg-fx" aria-hidden="true"><video className="bg-video" id="bg-video" ref={vid} muted loop playsInline preload="auto" hidden={modo !== "video"} src={modo === "video" ? "/" + F.video : undefined} poster={F.poster ? "/" + F.poster : undefined} onError={() => { if (total) setModo("fotos"); }} />{capa(0)}{capa(1)}<div className="bg-shade" /><div className="bg-area" id="bg-area">{enFotos ? "Machinery Hunters · " + (foto.area || "") : ""}</div></div>,
    boton: hay && <button type="button" className="theme-btn" id="fx-btn" title={texto} aria-label={texto} onClick={alternar}>{pausa ? "▶" : "❚❚"}</button>,
  };
}
