"use client";
import { createContext, useContext } from "react";
import type { Modelo } from "@/lib/modelo";
import type { Diagnostico, Oportunidad, Viaje } from "@/lib/tipos";

export type Coleccion = "oportunidades" | "viajes";

export interface Acciones {
  m: Modelo;
  offline: boolean;
  viajeFoco: string;
  setViajeFoco: (n: string) => void;
  filtroViaje: string;
  setFiltroViaje: (n: string) => void;
  diagSel: string;
  setDiagSel: (n: string) => void;
  ir: (vista: string) => void;
  toast: (msg: string) => void;
  fallo: (e: unknown) => void;
  cerrar: () => void;
  /** Sin argumentos abre el alta; con "preset" abre un alta con datos sugeridos. */
  abrirCliente: (r?: Oportunidad | null, preset?: Partial<Oportunidad>) => void;
  abrirViaje: (t?: Partial<Viaje>) => void;
  abrirVisita: (ref: string) => void;
  guardarFila: (id: string, cambio: Partial<Oportunidad>, silencioso?: boolean) => Promise<boolean>;
  agregar: (col: Coleccion, datos: object) => Promise<void>;
  agregarVarios: (col: Coleccion, datos: object[]) => Promise<number>;
  actualizar: (cambios: { col: Coleccion; id: string; datos: object }[]) => Promise<void>;
  eliminar: (col: Coleccion, id: string) => Promise<void>;
  cargarDiagnostico: (d?: Diagnostico) => void;
  accion: (a: "importar" | "exportar" | "plantilla" | "respaldar" | "restaurar") => void;
}

export const Contexto = createContext<Acciones | null>(null);
export function useApp(): Acciones {
  const c = useContext(Contexto);
  if (!c) throw new Error("useApp fuera de contexto");
  return c;
}
