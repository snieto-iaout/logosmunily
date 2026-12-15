// Escribe catalogo.json y README.md a partir de lo que hay en capturas/, mockups/ y generados-ia/.
//   node scripts/catalogo.mjs
// Lee scripts/capturas.json (versiones y metadatos de capturas), tmp/mockups/mockups.json y
// tmp/ia/posproceso.json (modelo y prompt de cada imagen IA). Si un tmp falta, usa el catálogo anterior.
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const RAW = 'https://raw.githubusercontent.com/snieto-iaout/logosmunily/main/';
const leer = (r, def) => fs.existsSync(path.join(RAIZ, r)) ? JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8')) : def;
const caps = leer('scripts/capturas.json');
const anterior = leer('catalogo.json', { archivos: [] }).archivos;
const deAntes = (ruta) => anterior.find((a) => a.ruta === ruta);
const fecha = (ruta) => (deAntes(ruta)?.fecha) ?? new Date().toISOString().slice(0, 10);
const enc = (r) => r.split('/').map(encodeURIComponent).join('/');

function recorrer(dir) {
  const abs = path.join(RAIZ, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? recorrer(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
}

const archivos = [];
// Capturas
for (const ruta of recorrer('capturas').filter((r) => r.endsWith('.png'))) {
  const [, carpeta, app, idioma, nombre] = ruta.split('/');
  const base = nombre.replace(/_(es|en)\.png$/, '');
  const dash = app === 'dashboard-admin';
  const rol = dash ? 'administrador' : base.split('-')[0];
  archivos.push({
    ruta, tipo: 'captura', plataforma: dash ? 'web' : 'android',
    app: app, rol, modulo: base.replace(/^(residente|operativo|dashboard)-/, ''), idioma,
    version: dash ? caps.version_dashboard : (rol === 'operativo' ? caps.version_operativo : caps.version_app),
    fecha: fecha(ruta), origen: 'captura', entorno: 'UAT, cuentas demo y PH de prueba',
  });
}
// Mockups
const mk = leer('tmp/mockups/mockups.json', null);
for (const ruta of recorrer('mockups').filter((r) => r.endsWith('.png'))) {
  const m = mk?.find((x) => x.archivo === ruta);
  const previo = deAntes(ruta);
  if (!m && !previo) continue;
  archivos.push(m ? {
    ruta, webp: m.webp, tipo: 'mockup', formato: m.formato, plataforma: m.formato === 'laptop-celular' ? 'web + android' : 'android',
    rol: m.rol, modulo: m.modulo, idioma: m.idioma,
    version: m.formato === 'laptop-celular' ? `dashboard ${caps.version_dashboard}; app ${caps.version_app}` : (m.rol === 'operativo' ? caps.version_operativo : caps.version_app),
    fecha: fecha(ruta), origen: 'mockup', capturas: m.capturas, tamano: `${m.ancho}x${m.alto}`,
  } : previo);
}
// Imágenes IA
const ia = leer('tmp/ia/posproceso.json', null);
for (const ruta of recorrer('generados-ia').filter((r) => r.endsWith('.png'))) {
  const [, mes, tipo, nombre] = ruta.split('/');
  const meta = ia?.find((x) => x.archivo === `${tipo}/${nombre.replace(/\.png$/, '')}`);
  const previo = deAntes(ruta);
  if (!meta && !previo) continue;
  archivos.push(meta ? {
    ruta, webp: ruta.replace(/\.png$/, '.webp'), tipo: { 'iconos-3d': 'icono-3d', ilustraciones: 'ilustracion', fondos: 'fondo' }[tipo],
    plataforma: null, rol: null, modulo: nombre.replace(/\.png$/, ''), idioma: null, version: null,
    fecha: meta.fecha.slice(0, 10), origen: 'IA', modelo: meta.modelo, metodo: meta.metodo,
    referencias: meta.referencias ?? [], prompt: meta.prompt,
  } : previo);
}

const catalogo = {
  descripcion: 'Catálogo de las capturas, mockups e imágenes generadas con IA del repo de marca de Munily. Cada ruta se sirve en raw.githubusercontent.com con la base indicada.',
  base_raw: RAW,
  actualizado: new Date().toISOString().slice(0, 10),
  versiones: { app_residentes: caps.version_app, munily_operativo: caps.version_operativo, dashboard: caps.version_dashboard },
  total: archivos.length,
  archivos,
};
fs.writeFileSync(path.join(RAIZ, 'catalogo.json'), JSON.stringify(catalogo, null, 2) + '\n');

// README
const img = (r, w) => `<img src="${enc(r)}" width="${w}" alt="${path.basename(r)}">`;
function tabla(lista, ancho, cols) {
  const filas = [];
  for (let i = 0; i < lista.length; i += cols) {
    const t = lista.slice(i, i + cols);
    filas.push('| ' + t.map((a) => `${img(a.ruta, ancho)}<br><sub><a href="${RAW}${enc(a.ruta)}">${path.basename(a.ruta)}</a></sub>`).join(' | ') + ' |');
    if (i === 0) filas.splice(0, 0, '| ' + t.map(() => ' ').join(' | ') + ' |', '|' + t.map(() => ':---:').join('|') + '|');
  }
  return filas.join('\n');
}
const grupo = (f) => archivos.filter(f);
const secCapturas = [];
for (const [titulo, app] of [['App de residentes', 'app-residentes'], ['Munily Operativo (guardas)', 'munily-operativo'], ['Dashboard de administradores', 'dashboard-admin']]) {
  for (const idioma of ['es', 'en']) {
    const l = grupo((a) => a.origen === 'captura' && a.app === app && a.idioma === idioma);
    if (!l.length) continue;
    secCapturas.push(`#### ${titulo} · ${idioma.toUpperCase()} (${l.length})\n\n${tabla(l, app === 'dashboard-admin' ? 260 : 150, app === 'dashboard-admin' ? 4 : 6)}`);
  }
}
const mks = grupo((a) => a.origen === 'mockup');
const secMockups = ['circulo', 'laptop-celular', 'inclinado', 'solo'].map((f) => {
  const l = mks.filter((a) => a.formato === f);
  const nombre = { circulo: 'Celular sobre círculo azul con tarjetas flotantes', 'laptop-celular': 'Portátil + celular', inclinado: 'Celular inclinado en 3D', solo: 'Celular solo' }[f];
  return l.length ? `#### ${nombre} (${l.length})\n\n${tabla(l, f === 'laptop-celular' ? 300 : 180, f === 'laptop-celular' ? 3 : 4)}` : '';
}).filter(Boolean);
const secIA = [['icono-3d', 'Íconos 3D', 110, 7], ['ilustracion', 'Ilustraciones', 180, 4], ['fondo', 'Fondos', 260, 3]].map(([t, n, w, c]) => {
  const l = grupo((a) => a.tipo === t);
  return l.length ? `#### ${n} (${l.length})\n\n${tabla(l, w, c)}` : '';
}).filter(Boolean);

const n = (f) => grupo(f).length;
const carpetasCapturas = [...new Set(archivos.filter((a) => a.origen === 'captura').map((a) => a.ruta.split('/').slice(0, 3).join('/')))];
const plantilla = fs.readFileSync(path.join(RAIZ, 'scripts/README.plantilla.md'), 'utf8');
const readme = plantilla
  .replaceAll('{{RAW}}', RAW)
  .replaceAll('{{FECHA}}', catalogo.actualizado)
  .replaceAll('{{V_APP}}', caps.version_app)
  .replaceAll('{{V_OPERATIVO}}', caps.version_operativo)
  .replaceAll('{{V_DASHBOARD}}', caps.version_dashboard)
  .replaceAll('{{N_CAPTURAS}}', String(n((a) => a.origen === 'captura')))
  .replaceAll('{{N_MOCKUPS}}', String(mks.length))
  .replaceAll('{{N_IA}}', String(n((a) => a.origen === 'IA')))
  .replaceAll('{{CARPETAS_CAPTURAS}}', carpetasCapturas.map((c) => `- \`${c}/\``).join('\n'))
  .replace('{{GALERIA_CAPTURAS}}', secCapturas.join('\n\n'))
  .replace('{{GALERIA_MOCKUPS}}', secMockups.join('\n\n'))
  .replace('{{GALERIA_IA}}', secIA.join('\n\n'));
fs.writeFileSync(path.join(RAIZ, 'README.md'), readme);
console.log(`catalogo.json: ${archivos.length} archivos (capturas ${n((a) => a.origen === 'captura')}, mockups ${mks.length}, IA ${n((a) => a.origen === 'IA')}); README.md escrito`);
