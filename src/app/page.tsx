import { redirect } from "next/navigation";
import Cargador from "@/components/Cargador";
import { ASESORES } from "@/datos/asesores";
import { DIAGNOSTICOS } from "@/datos/diagnosticos";
import { FONDO } from "@/datos/fondo";
import { PRECIERRE } from "@/datos/precierre";
import { usuarioActual } from "@/server/sesion";

export default async function Pagina() {
  const u = await usuarioActual();
  if (!u) redirect("/entrar");
  return <Cargador usuario={u.nombre} cfg={{ asesores: ASESORES, diagnosticos: DIAGNOSTICOS, precierre: PRECIERRE, fondo: FONDO }} />;
}
