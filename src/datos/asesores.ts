// Asesores y sus fotos. Para poner la foto de alguien: copia el archivo a public/img/asesores/ y escribe su nombre en "foto".
// activo:false marca a los ex asesores: se siguen mostrando en el historial con la etiqueta "ex asesor".
// marca: texto que acompaña al nombre en pantalla, más pequeño (David Olivas · Xpansión).
// exacto: nombres que solo cuentan si el texto es exactamente ese (ej. el embajador capturado solo como "Gabriel").
import type { Asesor } from "@/lib/tipos";
export const ASESORES: Asesor[] = [
  {nombre:"Javier López",    alias:["javier","jose javier"], foto:"javier-lopez.jpg"},
  {nombre:"Antonio Montes",  alias:["antonio"],               foto:"antonio-montes.jpg"},
  {nombre:"Iván López",      alias:["ivan"],                  foto:"ivan-lopez.jpg"},
  {nombre:"Martín González", alias:["martin"],                foto:"martin-gonzalez.jpg"},
  {nombre:"Ángel Medina",    alias:["angel"],                 foto:"angel-medina.jpg"},
  {nombre:"Gabriel Buchanan", alias:["gabriel buchanan"], exacto:["gabriel"], foto:"gabriel-buchanan.jpg", etiqueta:"Embajador"},
  {nombre:"David Olivas",    alias:["david olivas"],          foto:"david-olivas.jpg", marca:"Xpansión", etiqueta:"Coordinación de Desarrollo Comercial y Expansión"},
  {nombre:"Alejandro",       alias:["alejandro","alex"],      foto:"", activo:false},
  {nombre:"Emilio",          alias:["emilio"],                foto:"", activo:false},
  {nombre:"Airam",           alias:["airam"],                 foto:"", activo:false},
  {nombre:"Jaime",           alias:["jaime"],                 foto:"", activo:false},
  {nombre:"Sujeim",          alias:["sujeim"],                foto:"", activo:false, etiqueta:"ex colaboradora"},
  {nombre:"Josué Acosta",    alias:["josue"],                  foto:"", activo:false, etiqueta:"líder de sourcing"},
];