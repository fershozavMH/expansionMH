import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const PRODUCCION = process.env.NODE_ENV === "production";
export const COOKIE = PRODUCCION ? "__Host-mh_sesion" : "mh_sesion";

function secreto() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Falta SESSION_SECRET (mínimo 32 caracteres).");
  return s;
}

export const nuevoToken = () => randomBytes(32).toString("base64url");
export const huella = (token: string) => createHash("sha256").update(token).digest("hex");

const firma = (texto: string) => createHmac("sha256", secreto()).update(texto).digest("base64url");
const iguales = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Valor de la cookie: token.vencimiento.firma. La firma permite descartar cookies falsas sin consultar la base. */
export function firmarCookie(token: string, expira: Date) {
  const cuerpo = `${token}.${expira.getTime()}`;
  return `${cuerpo}.${firma(cuerpo)}`;
}
export function tokenDeCookie(valor?: string): string | null {
  const p = (valor || "").split(".");
  if (p.length !== 3 || !(Number(p[1]) > Date.now())) return null;
  return iguales(Buffer.from(p[2]), Buffer.from(firma(`${p[0]}.${p[1]}`))) ? p[0] : null;
}

const N = 32768, R = 8, P = 3, LARGO = 64;
const derivar = (clave: string, sal: Buffer, n: number, r: number, p: number, largo: number) =>
  new Promise<Buffer>((ok, mal) =>
    scrypt(clave.normalize("NFKC"), sal, largo, { N: n, r, p, maxmem: 256 * n * r }, (e, d) => (e ? mal(e) : ok(d))));

export async function hashClave(clave: string) {
  const sal = randomBytes(16);
  return ["scrypt", N, R, P, sal.toString("base64"), (await derivar(clave, sal, N, R, P, LARGO)).toString("base64")].join("$");
}

const SENUELO = ["scrypt", N, R, P, randomBytes(16).toString("base64"), randomBytes(LARGO).toString("base64")].join("$");
/** Sin hash guardado hace el mismo trabajo, para no revelar por el tiempo de respuesta si la cuenta existe. */
export async function claveCorrecta(clave: string, guardado: string | null) {
  const [, n, r, p, sal, hash] = (guardado || SENUELO).split("$");
  const esperado = Buffer.from(hash, "base64");
  const ok = iguales(await derivar(clave, Buffer.from(sal, "base64"), +n, +r, +p, esperado.length), esperado);
  return ok && guardado !== null;
}
