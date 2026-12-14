export interface Movimiento { tipo?: string; origen?: string; autor?: string; fecha?: string; texto?: string }

export interface Oportunidad {
  id: string;
  cliente: string; etapa: string;
  contacto?: string; tel?: string; viaje?: string; ciudad?: string; region?: string; industria?: string; tipo?: string;
  equipos?: string; asesor?: string; fuente?: string; opciones?: number | string; siguientePaso?: string;
  fechaSiguientePaso?: string; monto?: number | string; temperatura?: string; ventana?: string; ventanaPeriodo?: string;
  presupuesto?: string; prioridadOct?: boolean; prioridadMes?: string; notas?: string; creado?: string; actualizado?: string;
  zona?: string; categoria?: string; referido?: boolean; reactivado?: boolean; mesCierre?: string; embajador?: string;
  historial?: Movimiento[]; unidades?: number | string; banderas?: string[]; motivoPerdida?: string; etapaDesde?: string;
  ficha?: string; crm?: Record<string, unknown>;
}

export type Gastos = Record<string, number | string>;

export interface Viaje {
  id?: string;
  nombre: string;
  region?: string; fechaInicio?: string; fechaFin?: string; mes?: string; estatus?: string; equipo?: string;
  personas?: number | string; metaVisitas?: number | string; objetivo?: string; notas?: string;
  presupuesto?: Gastos; gasto?: Gastos; calc?: Gastos; vuelosComprados?: boolean; hospedajeReservado?: boolean;
}

export interface Datos { rev: number; oportunidades: Oportunidad[]; viajes: Viaje[] }

export interface Asesor {
  nombre: string; alias?: string[]; exacto?: string[]; foto?: string; marca?: string; etiqueta?: string; activo?: boolean;
}

export interface Visita {
  n: number; cliente: string; contacto?: string; ciudad: string; ltvcac: string; categoria: string; temperatura?: string;
  industria?: string; equipos: string; presupuesto: string; monto?: number; ventana: string; alertas?: string[];
  prioridadOct?: boolean; siguientePaso?: string; nota?: string;
}
export interface Punto { titulo: string; detalle: string; n?: number[] }

export interface Diagnostico {
  id: string; viaje: string; titulo: string; region?: string; estado?: string; fechaInicio?: string; fechaFin?: string;
  autor: string; equipoGira?: string; fuentes: string[]; resumen: string[]; objetivo?: string;
  ltvcac?: { ltv: number; cac: number; metaLtv: number; meta?: string; recompraEstado?: number };
  visitas: Visita[];
  sourcing: { prioridad: string; equipo: string; spec: string; n: number }[];
  criterioSourcing?: string;
  patrones: { n: number[]; texto: string }[];
  preferencias?: string;
  barreras: Punto[]; riesgos: Punto[]; senales: Punto[]; recomendaciones: Punto[];
}

/** `aliado: true` = equipo de un aliado: se muestra aparte y no suma a la meta de los asesores. */
export interface Partida { cliente: string; equipo: string; asesor: string; monto: number; vendido: boolean; aliado?: boolean }
export interface Precierre {
  mes: string; corte: string; titulo?: string; fuente?: string; metas: Record<string, number>; partidas: Partida[];
}

export interface Fondo { video?: string; poster?: string; segundos?: number; fotos: { img: string; area: string }[] }

/** Información de consulta que solo se entrega con la sesión iniciada. */
export interface Configuracion { asesores: Asesor[]; diagnosticos: Diagnostico[]; precierre: Precierre[]; fondo: Fondo }
