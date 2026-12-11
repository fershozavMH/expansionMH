import { conSesion, json } from "@/server/api";

export const GET = conSesion(async (_req, u) => json({ rev: u.rev }));
