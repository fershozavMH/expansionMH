import { FormActivar, Hoja } from "@/components/Acceso";
import { CLAVE_MIN } from "@/server/activacion";

export default function Activar() {
  return <Hoja titulo="Elige tu contraseña"><FormActivar minimo={CLAVE_MIN} /></Hoja>;
}
