import { redirect } from "next/navigation";
import { FormEntrar, Hoja } from "@/components/Acceso";
import { usuarioActual } from "@/server/sesion";

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  if (await usuarioActual()) redirect("/");
  return <Hoja titulo="Entrar al Pipeline"><FormEntrar lista={(await searchParams).lista === "1"} /></Hoja>;
}
