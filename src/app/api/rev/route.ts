import { conSesion, json } from "@/server/api";
import { leerRev } from "@/server/datos";

export const GET = conSesion(async () => json({ rev: await leerRev() }));
