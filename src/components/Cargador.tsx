"use client";
import dynamic from "next/dynamic";

// solo en el navegador: las fechas ("hoy", "vencido hace…") se calculan con el reloj de cada persona
const Cargador = dynamic(() => import("./App"), { ssr: false });
export default Cargador;
