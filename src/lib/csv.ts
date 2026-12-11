import { CATS, COLS, SOURCES, STAGES, TYPES, ZONAS } from "./constantes";
import { norm, num } from "./formato";
import { catDe, stageName, zonaDe } from "./modelo";
import type { Oportunidad } from "./tipos";

const BOM = "﻿";
const SI_NO = new Set(["prioridadOct", "referido", "reactivado"]);
// Excel ejecuta lo que empieza con estos signos: se antepone un apóstrofo para que lo lea como texto (los teléfonos con "+" se quedan igual)
const FORMULA = /^[=+\-@\t\r]/, SOLO_NUMEROS = /^[+-]?[\d\s().\/-]*$/;
const sinFormula = (v: unknown) => (typeof v === "string" && FORMULA.test(v) && !SOLO_NUMEROS.test(v) ? "'" + v : v);
const csvCell = (v: unknown) => { const s = String(sinFormula(v) ?? ""); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

export function textoCSV(rows: Oportunidad[]) {
  const head = COLS.map(c => c[1]).join(",");
  const valor = (r: Oportunidad, k: string): unknown => {
    const v = (r as unknown as Record<string, unknown>)[k];
    if (k === "etapa") return stageName(r.etapa);
    if (SI_NO.has(k)) return v ? "Si" : "No";
    if (k === "zona") return zonaDe(r);
    if (k === "categoria") return catDe(r);
    return v;
  };
  return BOM + head + "\n" + rows.map(r => COLS.map(([k]) => csvCell(valor(r, k))).join(",")).join("\n");
}

export function parseCSV(text: string) {
  // Excel en español a veces guarda con ";" como separador
  const first = text.split("\n")[0] || "", sep = first.split(";").length > first.split(",").length ? ";" : ",";
  const out: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); out.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(x => x.trim()));
}

/** Renglones del CSV listos para guardar; null si el archivo no tiene renglones. */
export function filasDeCSV(texto: string): Omit<Oportunidad, "id">[] | null {
  const data = parseCSV(texto.startsWith(BOM) ? texto.slice(1) : texto);
  if (data.length < 2) return null;
  const hdr = data[0].map(norm);
  const idx = COLS.map(([k, l]) => {
    const n = norm(l);
    return hdr.findIndex(h => h === n || h.startsWith(norm(l.split(" (")[0])) || h === norm(k) || (k === "monto" && h.startsWith("monto")));
  });
  const list: Omit<Oportunidad, "id">[] = [];
  for (const line of data.slice(1)) {
    const c: Record<string, string> = {};
    COLS.forEach(([k], i) => { if (idx[i] >= 0) c[k] = (line[idx[i]] || "").trim().replace(/^'(?=[=+\-@\t\r])/, "").trim(); });
    if (!c.cliente) continue;
    const st = STAGES.find(s => norm(s.n) === norm(c.etapa || "") || s.k === c.etapa);
    const si = (k: string) => /^s/i.test(c[k] || "");
    const now = new Date().toISOString();
    list.push({
      ...c, cliente: c.cliente,
      etapa: st ? st.k : c.asesor ? "2" : "1",
      opciones: num(c.opciones), monto: num(String(c.monto || "").replace(/[^0-9.]/g, "")), prioridadOct: si("prioridadOct"),
      tipo: TYPES.find(t => norm(t) === norm(c.tipo || "")) || "",
      fuente: SOURCES.find(t => norm(t) === norm(c.fuente || "")) || "Por definir",
      referido: si("referido"), reactivado: si("reactivado"),
      zona: ZONAS.find(z => z === String(c.zona || "").trim().toUpperCase().replace(/^ZONA\s*/, "")) || "",
      categoria: CATS.find(x => norm(x) === norm(c.categoria || "")) || "",
      mesCierre: /^(19|20)\d{2}-(0[1-9]|1[0-2])/.test(c.mesCierre || "") ? c.mesCierre.slice(0, 7) : "",
      creado: now, actualizado: now,
    });
  }
  return list;
}
