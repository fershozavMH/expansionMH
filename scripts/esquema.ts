// Crea o actualiza las tablas:  npm run db:esquema
import { readFileSync } from "node:fs";
import { pool } from "../src/server/db";

await pool().query(readFileSync(new URL("../base/esquema.sql", import.meta.url), "utf8"));
console.log("Tablas listas.");
await pool().end();
