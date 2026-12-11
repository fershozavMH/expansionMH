// Fondo animado del pipeline: video corporativo o, si no hay video, fotos de las áreas en carrusel continuo.
// Las fotos están en public/img/fondo/. Para agregar, quitar o reordenar, edita esta lista.
// segundos = tiempo que se queda cada foto en pantalla.
import type { Fondo } from "@/lib/tipos";
export const FONDO: Fondo = {
  // Si hay video, el fondo usa el video en ciclo continuo (sin sonido). Para volver a las fotos, deja video:"".
  video: "img/fondo/corporativo.mp4",
  poster: "img/fondo/corporativo.jpg",
  segundos: 6,
  fotos: [
    {img:"img/fondo/01-ventas.jpg",            area:"Ventas"},
    {img:"img/fondo/02-sourcing.jpg",          area:"Sourcing"},
    {img:"img/fondo/03-logistica.jpg",         area:"Logística"},
    {img:"img/fondo/04-recursos-humanos.jpg",  area:"Recursos Humanos"},
    {img:"img/fondo/05-corporativo.jpg",       area:"Corporativo"},
    {img:"img/fondo/06-expansion.jpg",         area:"Expansión"},
    {img:"img/fondo/07-finanzas.jpg",          area:"Finanzas"},
    {img:"img/fondo/08-direccion.jpg",         area:"Dirección"},
    {img:"img/fondo/09-marketing.jpg",         area:"Marketing"},
  ],
};
