import { MESES } from "./constantes";

const ACENTOS = /[̀-ͯ]/g;

export const num = (x: unknown): number => Number(x) || 0;
export const fmtMXN = (n: number) => (n ? "$" + Math.round(n).toLocaleString("es-MX") : "—");
export const fmtMXNk = (n: number) =>
  n >= 1e6 ? "$" + (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? "$" + Math.round(n / 1e3) + "k" : "$" + Math.round(n || 0);
export const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const pd = (s?: string | null): Date | null => {
  if (!s) return null;
  const d = new Date(s + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
};
export const daysSince = (iso?: string): number | null => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : null);
export const fmtDate = (s?: string) => { const d = pd(s); return d ? d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }) : ""; };
export const fmtDY = (iso?: string) => (iso ? fmtDate(iso) + " " + iso.slice(0, 4) : "");
export const pct = (a: number, b: number) => (b ? Math.round((a * 100) / b) + "%" : "—");
const ym = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
export const addMonths = (mes: string, i: number) => { const [y, m] = mes.split("-").map(Number); return ym(new Date(y, m - 1 + i, 1)); };
export const thisMonth = () => ym(new Date());
export const fmtMes = (mes?: string) => (mes ? MESES[+mes.slice(5, 7) - 1] + " " + mes.slice(0, 4) : "Sin fecha");
export const fmtFH = (iso?: string) => {
  if (!iso) return "sin fecha";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })
    + (String(iso).length > 10 ? ", " + d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }) : "");
};
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(ACENTOS, "").replace(/[^a-z]/g, "");
export const sinAcentos = (n?: string) => String(n || "").normalize("NFD").replace(ACENTOS, "").toLowerCase().trim();
export const cliKey = (s?: string) => sinAcentos(s).replace(/[^a-z0-9]/g, "");
export const telKey = (s?: string) => { const t = String(s || "").replace(/\D/g, ""); return t.length >= 10 ? t.slice(-10) : ""; };
export const sgnMXN = (d: number) => (d === 0 ? "$0" : (d > 0 ? "+" : "−") + fmtMXN(Math.abs(d)));
export const lvlP = (p: number) => (p >= 1 ? "ok" : p >= 0.6 ? "warn" : "bad");
export const sumMonto = (l: { monto?: number | string }[]) => l.reduce((a, r) => a + num(r.monto), 0);
export const plural = (n: number, a: string, b: string) => n + " " + (n === 1 ? a : b);
export const unicos = <T>(l: T[]) => [...new Set(l)];
export function topCount(vals: (string | undefined)[], k = 3): [string, number][] {
  const m: Record<string, number> = Object.create(null); // sin prototipo: un texto como "__proto__" es solo un texto
  vals.forEach(v => { if (v) m[v] = (m[v] || 0) + 1; });
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, k);
}
export function grpBy<T>(list: T[], fn: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  list.forEach(r => { const k = fn(r); if (!m.has(k)) m.set(k, []); m.get(k)!.push(r); });
  return [...m.entries()];
}
