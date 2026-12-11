import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, tokenDeCookie } from "./server/cifrado";

const ABIERTAS = new Set(["/entrar", "/activar", "/api/sesion", "/api/sesion/activar"]);
const LOGOS = /^\/img\/(logo-mh|xpansion-logo)[\w-]*\.(png|svg)$/;

/** Primera puerta: sin una cookie de sesión firmada no se entrega nada, ni siquiera fotos. La API y la página además revisan la sesión en la base. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (ABIERTAS.has(pathname) || LOGOS.test(pathname)) return NextResponse.next();
  if (tokenDeCookie(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (pathname === "/") return NextResponse.redirect(new URL("/entrar", req.url));
  return Response.json({ error: "sesión no iniciada" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

export const config = { matcher: ["/((?!_next/static|_next/webpack-hmr|__nextjs).*)"] };
