// Copia al .env de este repo las variables que necesitan los scripts, desde el .env del
// proyecto de videos de capacitación. Nunca imprime valores: solo qué nombres copió.
// Uso: node scripts/copiar-env.mjs "<ruta al .env de origen>"
import fs from 'node:fs';
import path from 'node:path';

const origen = process.argv[2];
if (!origen) { console.error('Uso: node scripts/copiar-env.mjs <ruta/.env>'); process.exit(1); }
// nombre en este repo <- nombre en el origen
const MAPA = {
  NAN_API_KEY: 'nan',
  BROWSERSTACK_USERNAME: 'BROWSERSTACK_USERNAME',
  BROWSERSTACK_ACCESS_KEY: 'BROWSERSTACK_ACCESS_KEY',
  RESIDENTE_EMAIL: 'RESIDENTE_EMAIL', RESIDENTE_PASSWORD: 'RESIDENTE_PASSWORD',
  ADMIN_EMAIL: 'ADMIN_EMAIL', ADMIN_PASSWORD: 'ADMIN_PASSWORD',
  GUARDIA_EMAIL: 'GUARDIA_EMAIL', GUARDIA_PASSWORD: 'GUARDIA_PASSWORD',
  DASHBOARD_UAT_URL: 'DASHBOARD_UAT_URL',
};
const valores = {};
for (const l of fs.readFileSync(origen, 'utf8').split(/\r?\n/)) {
  const m = l.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
  if (m) valores[m[1]] = m[2].trim();
}
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const gi = fs.readFileSync(path.join(raiz, '.gitignore'), 'utf8');
if (!/^\.env$/m.test(gi)) { console.error('.gitignore no excluye .env: no se escribe nada.'); process.exit(1); }
const lineas = [];
const copiadas = [];
for (const [dest, src] of Object.entries(MAPA)) {
  if (valores[src] !== undefined) { lineas.push(`${dest}=${valores[src]}`); copiadas.push(dest); }
}
fs.writeFileSync(path.join(raiz, '.env'), lineas.join('\n') + '\n');
console.log('Copiadas:', copiadas.join(' '));
console.log('Faltan:', Object.keys(MAPA).filter((k) => !copiadas.includes(k)).join(' ') || '(ninguna)');
