// Meta y precierre mensual de Expansión por asesor (pestaña "Meta por asesor").
// Cada bloque es un mes y forma el histórico de cumplimiento:
//   metas     = meta del mes por asesor en MXN (noviembre: "Metas de Expansión por Asesor · Noviembre", pág. 18).
//   partidas  = precierre: equipos comprometidos para cerrar en el mes (noviembre: mismo documento, pág. 10).
//   vendido:true = el equipo del precierre ya se vendió.
// El REAL de cada asesor no se captura aquí: se calcula solo con las ventas "Cerrado ganado" del pipeline
// cuyo "Mes de cierre" sea ese mes (las ventas compartidas se reparten por partes iguales).
// Para agregar un mes: copia el bloque completo, cambia "mes" (AAAA-MM), "corte", las metas y las partidas.
import type { Precierre } from "@/lib/tipos";
export const PRECIERRE: Precierre[] = [
  {
    mes: "2026-11",
    corte: "2026-11-25",
    titulo: "Cuatro equipos por $3.73 millones",
    fuente: "Metas de Expansión por Asesor · Noviembre, págs. 10 y 18",
    metas: {"Javier López":2000000, "Antonio Montes":2000000, "Iván López":1300000, "Martín González":700000, "Ángel Medina":0},
    partidas: [
      {cliente:"Luis Manuel Sanchez",  equipo:"Elevador Genie",                asesor:"Javier López",   monto:528355,  vendido:true},
      {cliente:"José Pablo Zamora",    equipo:"Retroexcavadora",               asesor:"Javier López",   monto:1200000, vendido:false},
      {cliente:"David Armando Flores", equipo:"Grúa de 40 toneladas",          asesor:"Antonio Montes", monto:1300000, vendido:false},
      {cliente:"Juan López",           equipo:"Grúa articulada de 6 toneladas", asesor:"Antonio Montes", monto:700000,  vendido:true},
    ],
  },
  {
    mes: "2026-12",
    corte: "2026-12-12",
    titulo: "Meta Expansión Diciembre 2026",
    fuente: "Meta Expansión Diciembre 2026 (tabla de David Olivas)",
    // La meta de cada asesor es el monto de su renglón en la tabla de diciembre. Martín González y Ángel Medina no llevan meta en diciembre.
    metas: {"Javier López":1250000, "Iván López":1200000, "Antonio Montes":700000, "Martín González":0, "Ángel Medina":0},
    partidas: [
      {cliente:"José Pablo Zamora",  equipo:"Retroexcavadora", asesor:"Javier López",   monto:1250000, vendido:false},
      {cliente:"José Luis Martínez", equipo:"Excavadora",      asesor:"Iván López",     monto:1200000, vendido:false},
      {cliente:"David Armando",      equipo:"Por definir",     asesor:"Antonio Montes", monto:700000,  vendido:false},
      // Aliado: no es asesor del equipo, por eso va aparte y no suma a la meta de los asesores.
      {cliente:"Silvia Salazar",     equipo:"Bomba de concreto", asesor:"Víctor Avilés", monto:2388500, vendido:false, aliado:true},
    ],
  },
];
