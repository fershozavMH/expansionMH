/* Diagnósticos de gira: información de consulta (solo lectura) que la app muestra en la pestaña "Diagnóstico"
   y en la ficha de cada cliente. Para agregar otra gira, copia un objeto completo y cambia su contenido.
   Fuentes de la gira Veracruz:
   - "Diagnóstico de Visitas — Gira Veracruz 2026.pdf" (26 sep 2026)
   - "Radar LTV_CAC Veracruz.html" (concentrado de 14 minutas)
   Donde las fuentes difieren se usa el PDF y la diferencia queda anotada en "nota". */
import type { Diagnostico } from "@/lib/tipos";
export const DIAGNOSTICOS: Diagnostico[] = [
{
  id: "veracruz-2026-09",
  viaje: "Veracruz · Sep 2026",
  titulo: "Diagnóstico de Visitas — Gira Comercial / Expansión Veracruz",
  region: "Veracruz (Coatzacoalcos, Orizaba, Veracruz / Boca del Río)",
  estado: "Veracruz",
  fechaInicio: "2026-09-22",
  fechaFin: "2026-09-24",
  autor: "David Olivas Diaz · Coordinación de Desarrollo Comercial y Expansión",
  equipoGira: "David Olivas Diaz y Javier",
  fuentes: [
    "Diagnóstico de Visitas — Gira Veracruz 2026 (PDF, 26 sep 2026)",
    "Radar LTV/CAC Veracruz (concentrado de 14 minutas)"
  ],
  resumen: [
    "En 3 días de gira (22–24 sep 2026) por Coatzacoalcos, Orizaba y Boca del Río / Veracruz Puerto se realizaron 14 visitas y consultas comerciales. Se confirmó en el terreno que Veracruz tiene la tasa de recompra más alta de la República para Machinery Hunters: 46% de los clientes del estado vuelven a comprar, cifra mencionada de forma independiente en al menos 6 de las 14 conversaciones.",
    "De las 14 oportunidades: 4 son clientes actuales en postventa o recompra, 5 son prospectos calientes con necesidad, presupuesto y timeline a menos de 60 días, y 5 son prospectos de mediano plazo sujetos a aprobación interna o ciclo de inversión.",
    "Tres conversaciones propusieron, sin que se les preguntara, un modelo de agente local o pop-up en Veracruz. En contraparte, hay un caso crítico de servicio (Edrey) y un vacío operativo recurrente: no existe un esquema formal de garantía/fianza para anticipos, lo que hoy frena al menos 2 cierres."
  ],
  objetivo: "Piloto de la metodología que liga las visitas de expansión con inteligencia de mercado para Sourcing: (1) levantar necesidades reales de equipo por cliente, (2) perfilar al comprador y su capacidad de pago y (3) alimentar con criterios concretos al área de compras en USA y Canadá. Responde a la encomienda del CEO, Justin Ritchie, de que Expansión entregue resultados medibles; es la base del análisis histórico 2025–2026 con Carlos Campillo.",
  ltvcac: {
    ltv: 4, cac: 10, metaLtv: 50,
    meta: "La Subdirección (Yuri Ramírez) pidió equilibrar la atención de Expansión en 50% clientes de recompra (LTV) y 50% clientes nuevos (CAC) en los próximos meses.",
    recompraEstado: 46
  },
  visitas: [
    { n:1, cliente:"Mario Domínguez", contacto:"", ciudad:"Coatzacoalcos", ltvcac:"LTV", categoria:"Cliente actual (postventa)", temperatura:"Postventa", industria:"",
      equipos:"Reparación integral grúa Hiab, certificación de 8 operadores, emplacamiento", presupuesto:"N/D — garantía", monto:0, ventana:"En curso",
      alertas:["Riesgo detractor"], prioridadOct:false, siguientePaso:"",
      nota:"Fuente de referidos (refirió a Jesús Cabrera). Garantía técnica incumplida: la bitácora de inspección de la grúa Hiab no coincide con el estado real (fugas de frenos, caja de control fracturada, desgaste en dirección); en reparación con Cargotecnia. Lo vincula con fraudes de terceros que conoce en la región. La SCT no permite emplacar unidades anteriores a 2018 en Veracruz." },
    { n:2, cliente:"Jaziel y César González", contacto:"", ciudad:"Veracruz / Oaxaca", ltvcac:"CAC", categoria:"Prospecto tibio (alianza estratégica)", temperatura:"Tibio", industria:"Concreto",
      equipos:"Ollas revolvedoras Kenworth/International, tractocamiones, bombas de concreto", presupuesto:"N/D", monto:0, ventana:"Compra de flota a mediados de 2027",
      alertas:["Alianza"], prioridadOct:false, siguientePaso:"",
      nota:"Proponen que su empresa actúe como canal de ventas / representante local, con su red de alcaldes y empresarios. Mencionaron el 46% de recompra." },
    { n:3, cliente:"Jesús Cabrera", contacto:"", ciudad:"Veracruz", ltvcac:"CAC", categoria:"Prospecto caliente", temperatura:"Caliente", industria:"",
      equipos:"Camión grúa 9 t (Hiab/Palfinger/National sin sensores) sobre International o Kenworth, camioneta 5.5 t con brazo, pickup diésel doble eje sin urea (GMC o Ram 2017+)", presupuesto:"Capital disponible a fin de octubre", monto:0, ventana:"Cierre en octubre",
      alertas:[], prioridadOct:true, siguientePaso:"",
      nota:"Referido de Mario Domínguez. Sin sensores ni urea. (El Radar lo ubica en Coatzacoalcos.)" },
    { n:4, cliente:"Kevin Paredo", contacto:"", ciudad:"Boca del Río", ltvcac:"LTV", categoria:"Cliente actual (recompra)", temperatura:"Tibio", industria:"",
      equipos:"Retroexcavadora 2022–2025 con kit hidráulico rompeconcreto", presupuesto:"~$1,000,000 MXN", monto:1000000, ventana:"Inicios de 2027",
      alertas:[], prioridadOct:false, siguientePaso:"",
      nota:"Reporta demanda de grúas articuladas de 9 y 3.5 t; interés en programa de afiliados. Mencionó el 46% de recompra. (En el Radar aparece como “Kenin Paredo”, en Veracruz.)" },
    { n:5, cliente:"Ing. Enrique Cruz", contacto:"", ciudad:"Orizaba", ltvcac:"CAC", categoria:"Prospecto caliente (bloqueado por falta de garantías)", temperatura:"Caliente", industria:"Avícola (naves) · nacional",
      equipos:"Grúa Titán tipo aguilón, 500 kg a 13–23 m de alcance", presupuesto:"$2–3 millones MXN por unidad", monto:2000000, ventana:"Menos de 1 mes, sujeto a fianza",
      alertas:["Exige fianza/garantía"], prioridadOct:true, siguientePaso:"",
      nota:"Condiciona su primera compra a un documento de garantía/fianza para anticipos y ofreció compartir el modelo de fianza que usa con otros proveedores. Describió el esquema pop-up que MH evalúa en Guadalajara, CDMX y Monterrey y lo asocia con Veracruz. Mencionó el desayuno con alcaldes." },
    { n:6, cliente:"PROMAQUIN", contacto:"José Manuel Trejo", ciudad:"Veracruz", ltvcac:"CAC", categoria:"Prospecto tibio", temperatura:"Tibio", industria:"",
      equipos:"Equipo dual compacto hidrolavadora + succión (tipo Vactor 2100, chasis corto/rabón) o solo succión", presupuesto:"N/D", monto:0, ventana:"Sujeto a evento de networking oct–nov",
      alertas:["Pop-Up"], prioridadOct:false, siguientePaso:"",
      nota:"Ofrece un predio bardeado y pavimentado de 6,000–7,000 m² en Veracruz para exhibición y consignación. Mencionó el desayuno con alcaldes." },
    { n:7, cliente:"Raúl Reynaga (CIVICON)", contacto:"Raúl Reynaga", ciudad:"Boca del Río", ltvcac:"LTV", categoria:"Cliente actual (recompra + alianza)", temperatura:"Tibio", industria:"",
      equipos:"2–3 Bobcat con 10 aditamentos (martillo, rodillo, barredora, compactadora, cortadora, pinzas), lowboy 35 t; envío consolidado", presupuesto:"Medio, por definir", monto:0, ventana:"Dic 2026 – ene 2027",
      alertas:["Alianza"], prioridadOct:false, siguientePaso:"",
      nota:"Propuesta de alianza. Quiere vender una grúa de 40 t en consignación. (El PDF lo ubica en Veracruz/Orizaba.)" },
    { n:8, cliente:"Grupo CICA", contacto:"Gerardo Peña", ciudad:"Coatzacoalcos", ltvcac:"CAC", categoria:"Prospecto tibio", temperatura:"Tibio", industria:"",
      equipos:"Rodillo pata de cabra, pavimentadora Finisher (CAT 1555/5000, seminueva de menos de 8 años)", presupuesto:"N/D", monto:0, ventana:"Seguimiento en ~1.5 meses",
      alertas:[], prioridadOct:false, siguientePaso:"",
      nota:"Solo CAT. Mencionó el 46% de recompra y el desayuno con alcaldes." },
    { n:9, cliente:"JQ Instalaciones / Galiper", contacto:"Vía Iván", ciudad:"Coatzacoalcos / Salina Cruz", ltvcac:"CAC", categoria:"Prospecto caliente / urgente", temperatura:"Caliente", industria:"Oil & gas",
      equipos:"Grúa RT 160 t, montacargas, compresores, terracería, Titán/Hiab (modelos 2020+)", presupuesto:"N/D", monto:0, ventana:"Proyecto inicia 1a semana de noviembre",
      alertas:["Urgente"], prioridadOct:true, siguientePaso:"",
      nota:"Urgente, oil & gas. Modelos 2020+, mecánicos donde aplique." },
    { n:10, cliente:"Enrique Méndez", contacto:"", ciudad:"Coatzacoalcos", ltvcac:"CAC", categoria:"Prospecto caliente", temperatura:"Caliente", industria:"",
      equipos:"Camión de succión simple (tamaño moderado, sin sistema dual de agua), plataforma de tijera ~7 m", presupuesto:"Compra directa en subasta", monto:0, ventana:"Subasta el 29 de octubre",
      alertas:["Objeción de IVA"], prioridadOct:true, siguientePaso:"",
      nota:"Objetó el IVA sobre el flete; prefiere la compra directa en subasta. Mencionó el 46% de recompra. (El Radar lo ubica en Veracruz.)" },
    { n:11, cliente:"Edrey", contacto:"", ciudad:"Veracruz", ltvcac:"LTV", categoria:"Cliente actual (recuperación de confianza)", temperatura:"Tibio", industria:"Gestión de residuos",
      equipos:"3 unidades roll-off / chasis-cabina", presupuesto:"~$1,300,000 MXN c/u (Radar: chasis-cabina ~$700k)", monto:3900000, ventana:"Junta de socios en dic; compra 1er semestre 2027",
      alertas:["Mala experiencia previa"], prioridadOct:false, siguientePaso:"Propuesta formal comparativa roll-off vs. chasis-cabina antes de su junta de diciembre",
      nota:"Caso crítico de servicio: en su primera compra hubo cambios de flete no informados (de 900 a 2,500 USD), un mes de retraso por autorización de fondos y un problema de facturación a tres socios que obligó a formalizar la copropiedad ante notario. El equipo reconoció la falla; pide una segunda oportunidad. Mencionó el 46% de recompra. Monto piso: 3 × $1.3M." },
    { n:12, cliente:"Concretos CAGSA", contacto:"Iván Enzastiga", ciudad:"Veracruz", ltvcac:"CAC", categoria:"Prospecto tibio", temperatura:"Tibio", industria:"Concreto",
      equipos:"2–3 ollas revolvedoras 2015–19 (Kenworth/Freightliner/Peterbilt, no Mack), retroexcavadora/cargador CAT o John Deere", presupuesto:"N/D", monto:0, ventana:"Diciembre o feb–mar 2027, sujeto a consejo directivo",
      alertas:[], prioridadOct:false, siguientePaso:"",
      nota:"El consejo exige una comparativa de consumo de combustible vs. carga." },
    { n:13, cliente:"Ray y Víctor Hugo Méndez", contacto:"", ciudad:"Orizaba", ltvcac:"CAC", categoria:"Prospecto tibio", temperatura:"Tibio", industria:"",
      equipos:"Cama baja (lowboy) para grúa propia de 40–43 t, plataforma ~3.5 m de ancho", presupuesto:"N/D", monto:0, ventana:"Sin fecha fija (previsión operativa)",
      alertas:[], prioridadOct:false, siguientePaso:"",
      nota:"Quiere el emplacamiento resuelto. (La tabla de visitas del PDF dice 34–43 t; Sourcing y Radar dicen 40–43 t.)" },
    { n:14, cliente:"Ing. Rodolfo Montero", contacto:"", ciudad:"Veracruz", ltvcac:"CAC", categoria:"Prospecto caliente", temperatura:"Caliente", industria:"",
      equipos:"Grúa articulada 2–2.5 t sobre Ford F-Series, alcance ~8 m (28 ft), modelo 2012+", presupuesto:"$950,000 – $1,300,000 MXN", monto:950000, ventana:"Anticipos desde dic; cierre ene–feb 2027",
      alertas:["Víctima de fraudes antes"], prioridadOct:true, siguientePaso:"",
      nota:"Sufrió estafas previas con depósitos por equipo nunca entregado; necesita garantía documentada. Mencionó el desayuno con alcaldes." }
  ],
  sourcing: [
    { prioridad:"Urgente (nov)", equipo:"Grúa RT 160 t, montacargas, compresores", spec:"Modelos 2020+, mecánicos donde aplique", n:9 },
    { prioridad:"Urgente (oct)", equipo:"Camión grúa 9 t sin sensores", spec:"Hiab/Palfinger/National sobre International o Kenworth, estándar", n:3 },
    { prioridad:"Urgente (oct)", equipo:"Pickup doble eje diésel sin urea", spec:"GMC o Ram 2017+", n:3 },
    { prioridad:"Alta", equipo:"Grúa Titán con aguilón", spec:"500 kg a 13–23 m de alcance", n:5 },
    { prioridad:"Alta", equipo:"Grúa articulada en Ford F-Series", spec:"2.5 t, alcance ~8 m (28 ft), modelo 2012+", n:14 },
    { prioridad:"Alta", equipo:"Retroexcavadora", spec:"2022–2025, con kit hidráulico rompeconcreto", n:4 },
    { prioridad:"Alta", equipo:"Camión de succión simple", spec:"Tamaño moderado, sin sistema dual de agua", n:10 },
    { prioridad:"Alta", equipo:"Plataforma de tijera", spec:"~7 m de altura", n:10 },
    { prioridad:"Media", equipo:"3 unidades roll-off / chasis-cabina", spec:"Chasis-cabina + sistema roll-off nuevo, ~$1.3M c/u", n:11 },
    { prioridad:"Media", equipo:"2–3 Bobcat + lowboy 35 t", spec:"Con 10 aditamentos (martillo, rodillo, barredora, compactadora, cortadora, pinzas)", n:7 },
    { prioridad:"Media", equipo:"Rodillo pata de cabra + pavimentadora Finisher", spec:"CAT 1555/5000, seminueva de menos de 8 años", n:8 },
    { prioridad:"Media", equipo:"2–3 revolvedoras + cargador/retro", spec:"Kenworth/Freightliner/Peterbilt 2015–19 (no Mack); CAT/John Deere", n:12 },
    { prioridad:"Media", equipo:"Equipo dual hidrolavadora + succión", spec:"Tipo Vactor 2100, chasis corto", n:6 },
    { prioridad:"Baja", equipo:"Ollas revolvedoras + tractocamiones", spec:"Kenworth/International", n:2 },
    { prioridad:"Baja", equipo:"Cama baja (lowboy)", spec:"Carga de 40–43 t, plataforma ~3.5 m de ancho", n:13 }
  ],
  criterioSourcing: "Para toda búsqueda en Veracruz: evitar sensores electrónicos de carga y motores con urea salvo que el cliente lo pida; priorizar marcas con refacciones disponibles localmente.",
  patrones: [
    { n:[1,3,4,9,14], texto:"Grúas articuladas (Hiab / Palfinger / National) sobre chasis IH / KW / F-Series" },
    { n:[2,12], texto:"Ollas revolvedoras 2015–19" },
    { n:[4,12], texto:"Retroexcavadora / cargador CAT-JD con kit hidráulico" },
    { n:[6,10], texto:"Succión / Vactor" },
    { n:[7,13,2], texto:"Cama baja / lowboy; tractocamión" }
  ],
  preferencias: "Marcas americanas de chasis (Kenworth, International, Freightliner, Peterbilt) y de plumas (Hiab, Palfinger, National); en movimiento de tierra, Caterpillar y John Deere. Rechazo explícito y repetido a sensores electrónicos de carga, a motores con urea (fallas costosas en campo) y a maquinaria de origen chino (percibida como menos durable).",
  barreras: [
    { titulo:"Confianza en anticipos", n:[1,5,14], detalle:"Fraudes previos; requiere garantía documentada." },
    { titulo:"Fallas de proceso o postventa", n:[1,11], detalle:"Bitácora que no coincide con el estado real (#1); flete y facturación (#11)." },
    { titulo:"Transparencia de precio / IVA", n:[10], detalle:"Objeción al IVA sobre el flete." },
    { titulo:"Ventana institucional", n:[], detalle:"Desayuno con alcaldes fin de oct / inicio de nov; municipios con más presupuesto en su 2º año." }
  ],
  riesgos: [
    { titulo:"Caso crítico — Edrey", n:[11], detalle:"Cambios de flete no informados, retraso de un mes y problema de facturación a tres socios. Sigue interesado en 3 unidades, pero depende de corregir procesos de Ventas, Sourcing, Logística y Administración." },
    { titulo:"Sin esquema formal de garantía o fianza para anticipos", n:[5,14], detalle:"Es la objeción más repetida entre prospectos nuevos y el principal freno de conversión detectado en campo." },
    { titulo:"Garantía técnica incumplida — Mario Domínguez", n:[1], detalle:"Bitácora de la grúa Hiab no coincide con el estado real; en reparación con Cargotecnia." },
    { titulo:"Restricción de emplacamiento en Veracruz", n:[1,13], detalle:"La SCT no permite emplacar unidades anteriores a 2018 en el estado; considerarlo en toda cotización con equipo más antiguo." }
  ],
  senales: [
    { titulo:"46% de recompra en Veracruz", detalle:"La más alta del territorio; mencionada sin preguntar en 6 conversaciones (#2, #4, #5, #8, #10, #11). Respalda dar más peso a LTV en esta plaza." },
    { titulo:"Pop-Up / agente local validado en 3 conversaciones", detalle:"PROMAQUIN ofrece predio de 6,000–7,000 m²; Jaziel y César González proponen ser canal de ventas; el Ing. Enrique Cruz describe el esquema pop-up y lo asocia con Veracruz." },
    { titulo:"Desayuno con alcaldes y empresarios (oct–nov)", detalle:"Mencionado en al menos 4 minutas (PROMAQUIN, Grupo CICA, Ing. Enrique Cruz, Ing. Rodolfo Montero), sin sede ni responsable definidos. Municipios con mayor presupuesto en su 2º año: ventana para nuevos LTV institucionales." }
  ],
  recomendaciones: [
    { titulo:"Evaluar formalmente un Pop-Up en Veracruz con agente de casa", detalle:"Cotizar el predio de PROMAQUIN, definir el esquema legal de representación/consignación y llevarlo como propuesta concreta." },
    { titulo:"Diseñar un esquema formal de garantía/fianza para anticipos", detalle:"Frena al menos 2 cierres calientes (Ing. Enrique Cruz, Ing. Rodolfo Montero) y es raíz del caso Edrey. Proponerlo con Administración y Legal, usando el modelo que ofreció el Ing. Enrique Cruz." },
    { titulo:"Capitalizar el desayuno con alcaldes (oct–nov)", detalle:"Evento natural de lanzamiento del Pop-Up/agente de casa y para consolidar las 5 relaciones calientes." },
    { titulo:"Cerrar el ciclo con Edrey antes de su junta de diciembre", detalle:"Presentar internamente la retroalimentación de fallas y entregar una propuesta comparativa (roll-off vs. chasis-cabina)." }
  ]
}
];
