// Catálogos y reglas de negocio, copiados tal cual de la app original (public/app.js).

export const STAGES = [
  {k:"1", n:"Necesidad levantada", c:"s1"},
  {k:"2", n:"Asignado a asesor", c:"s2"},
  {k:"3", n:"Opciones enviadas", c:"s3"},
  {k:"4", n:"Cotización / negociación", c:"s4"},
  {k:"W", n:"Cerrado ganado", c:"won"},
  {k:"L", n:"Cerrado perdido", c:"lost"},
  {k:"P", n:"En pausa", c:"pause"},
];
export const STAGE_COLORS: Record<string,string> = {"1":"var(--line)","2":"var(--muted)","3":"var(--brand)","4":"var(--accent)","W":"var(--good)","L":"var(--bad)","P":"var(--surface-2)"};
export const TYPES = ["Nuevo","Existente","Potencial"];
export const SOURCES = ["Inventario","Broker","Por definir"];
export const ACTIVE = new Set<string>(["1","2","3","4"]);
export const VIEWS = ["dash","pipe","trips","plan","diag","r26","r25","comp","meta"];
// meta formal de Expansión 2027 (MH-PROY-EXP-2027): $6M MXN al mes; 65 % zona A, 25 % B, 10 % C
export const META_MES = 6000000;
export const ZONAS = ["A","B","C"];
export const ZONA_PESO: Record<string,number> = {A:.65, B:.25, C:.10};
export const CATS = ["Grúas","Retroexcavadoras","Bombas de concreto","Trompos y revolvedoras","Minicargadores y cargadores","Plataformas y montacargas","Movimiento de tierra","Camiones y tractocamiones","Remolques y cama baja","Otros"];
// la zona y la categoría se capturan a mano; si faltan se deducen de la ciudad y del equipo (se pueden corregir al editar)
export const ZONA_A = /cdmx|ciudad de m[eé]xico|edo\.? ?m[eé]x|texcoco|[aá]lvaro obreg|magdalena contreras|guadalajara|jalisco|monterrey|nuevo le[oó]n|apodaca|escobedo|san pedro garza/i;
export const CAT_RULES: [RegExp,string][] = [[/bomba/i,"Bombas de concreto"],[/trompo|revolvedor|olla/i,"Trompos y revolvedoras"],[/lowboy|low boy|cama baja/i,"Remolques y cama baja"],
  [/gr[uú]a|tit[aá]n|canastilla|hiab|articulad/i,"Grúas"],[/retro/i,"Retroexcavadoras"],[/minicargador|bobcat|cargador/i,"Minicargadores y cargadores"],
  [/tijera|genie|montacargas|manipulador|elevad/i,"Plataformas y montacargas"],[/bulldozer|zanjadora|rodillo|pavimentadora|motoconformadora|excavadora|compactador|terracer/i,"Movimiento de tierra"],
  [/cami[oó]n|tracto|pick ?up|roll-?off|rollback|chasis|succi[oó]n/i,"Camiones y tractocamiones"],[/log[ií]stica/i,"Otros"]];
export const TRIP_EST = ["Planeado","Confirmado","Realizado","Cancelado"];
export const EST_CLS: Record<string,string> = {Planeado:"s3", Confirmado:"warn", Realizado:"ok", Cancelado:"bad"};
export const GASTOS: [string,string][] = [["vuelos","Vuelos / autobús"],["hospedaje","Hospedaje"],["viaticos","Alimentos y viáticos"],["auto","Renta de auto"],["combustible","Combustible y casetas"],["otros","Otros"]];
export const G_COL: Record<string,string> = {vuelos:"var(--brand)", hospedaje:"var(--accent)", viaticos:"var(--good)", auto:"var(--ltv)", combustible:"var(--warn)", otros:"var(--muted)"};
export const INDUSTRIAS = ["Construcción","Concreto","Grúas e izaje","Gestión de residuos","Oil & gas","Transporte y logística","Minería","Agroindustria","Renta de maquinaria","Servicios industriales","Sector eléctrico","Alianza"];
export const ESTADOS_MX = ["Aguascalientes","Baja California","Baja California Sur","Campeche","Chiapas","Chihuahua","CDMX / Edo. Méx.","Ciudad de México","Coahuila","Colima","Durango","Estado de México","Guanajuato","Guerrero","Hidalgo","Jalisco","Michoacán","Morelos","Nayarit","Nuevo León","Oaxaca","Puebla","Querétaro","Quintana Roo","San Luis Potosí","Sinaloa","Sonora","Tabasco","Tamaulipas","Tlaxcala","Veracruz","Yucatán","Zacatecas"];
export const BANDERAS = ["Mala experiencia previa","Exige garantía/fianza","Alianza","Postventa pendiente","Subasta","Emplacamiento"];
export const MOTIVOS = ["","Precio","Sin presupuesto","Compró a otro proveedor","Equipo no disponible","Financiamiento","Sin respuesta","Pospuso la compra","Otro"];
export const OTRA = "__otra__";
// campos del seguimiento que alimentará el CRM; cuando r.crm traiga el campo, se bloquea
export const CRM_CAMPOS = ["asesor","etapa","siguientePaso","fechaSiguientePaso","monto","motivoPerdida"];
export const COLS: [string,string][] = [["cliente","Cliente"],["contacto","Contacto"],["tel","Telefono/Correo"],["viaje","Viaje"],["ciudad","Ciudad"],["region","Estado"],["industria","Industria"],["tipo","Tipo cliente"],["equipos","Equipos solicitados"],["asesor","Asesor"],["fuente","Origen equipo"],["etapa","Etapa"],["opciones","Opciones enviadas"],["siguientePaso","Siguiente paso"],["fechaSiguientePaso","Fecha siguiente paso (AAAA-MM-DD)"],["monto","Monto MXN"],["temperatura","Temperatura"],["ventana","Ventana de compra"],["presupuesto","Presupuesto declarado"],["prioridadOct","Prioritario octubre (Si/No)"],["notas","Notas"],["zona","Zona (A/B/C)"],["categoria","Categoria equipo"],["mesCierre","Mes de cierre (AAAA-MM)"],["embajador","Embajador"],["referido","Referido (Si/No)"],["reactivado","Reactivado (Si/No)"]];
export const DEMANDA: [string,RegExp][] = [
  ["Grúas articuladas", /articulad|hiab|palfinger|national|con brazo/i],
  ["Otras grúas (RT, Titán, remolque)", /gr[uú]a (rt|tit|remolque)|\brt\b|tit[aá]n|aguil|agui[oó]n/i],
  ["Montacargas y manipuladores", /montacarga|manipulador|telesc[oó]pic/i],
  ["Retroexcavadoras y cargadores", /retro|cargador|bobcat/i],
  ["Revolvedoras, trompos y bombas de concreto", /revolvedor|olla|trompo|bomba de concreto/i],
  ["Tractocamiones y camiones", /tracto|cami[oó]n|volteo|chasis|roll-off|pickup|camioneta|g[oó]ndola/i],
  ["Cama baja / lowboy", /lowboy|low boy|cama baja/i],
  ["Succión / Vactor", /succi[oó]n|vactor|hidrolav/i],
  ["Compactación y pavimentación", /rodillo|pavimentador|finisher|compact/i],
  ["Generadores y compresores", /generador|compresor/i],
  ["Plataformas de elevación", /plataforma|tijera|elevador/i],
  ["Zanjadoras y terracería", /zanjadora|terracer/i],
];
export const RIESGOS_AUTO: [string,RegExp,string][] = [
  ["Confianza / garantía en anticipos", /fianza|garant[ií]a|fraude|estafa|confianza/i, "Clientes que piden garantía documentada o tuvieron malas experiencias con anticipos."],
  ["Postventa o fallas de servicio", /postventa|falla|bit[aá]cora|mala experiencia/i, "Casos abiertos de servicio que pueden frenar la recompra."],
  ["Precio, IVA o flete", /\biva\b|flete/i, "Objeciones de transparencia de precio."],
  ["Emplacamiento", /emplac/i, "Restricciones de emplacamiento que afectan la cotización."],
  ["Citas no realizadas", /cita pendiente|no se realiz/i, "Citas agendadas que no se concretaron; hay que reagendar."],
];
export const SENALES_AUTO: [string,RegExp,string][] = [
  ["Alianzas propuestas", /alianza/i, "Contactos que proponen alianza o representación; no son compra directa."],
  ["Referidos", /refiri|referid/i, "Clientes que llegaron o refirieron a otros: fuente de prospectos."],
  ["Consignación / Pop-Up", /consign|pop.?up|predio/i, "Ofertas de espacio o equipo en consignación."],
  ["Subastas", /subasta/i, "Clientes que prefieren o comparan con compra en subasta."],
  ["Programa de afiliados", /afiliad/i, "Interés en el programa de afiliados de MH."],
];
export const ALL = "__general__";
export const MESES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
export const MES3=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
export const MESES_L=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
export const USUARIO = "David Olivas";
