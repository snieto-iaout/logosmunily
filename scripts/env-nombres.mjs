// Imprime SOLO los nombres de las variables de un .env (nunca los valores).
// Uso: node scripts/env-nombres.mjs <ruta/.env>
import fs from 'node:fs';
const ruta = process.argv[2];
const nombres = fs.readFileSync(ruta, 'utf8').split(/\r?\n/)
  .map((l) => l.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1]).filter(Boolean);
console.log(nombres.join(' '));
