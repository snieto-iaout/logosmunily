// Escribe catalogo.json y README.md a partir de todas las imágenes del repo: logos, ICONOS 3D Munily/,
// screanshots munily/ (versión anterior), capturas/, mockups/ y generados-ia/.
//   node scripts/catalogo.mjs
// Lee scripts/capturas.json (versiones y metadatos de capturas), tmp/mockups/mockups.json y
// tmp/ia/posproceso.json (modelo y prompt de cada imagen IA). Si un tmp falta, usa el catálogo anterior.
// Lo que se escribe a mano vive en catalogo.json y se conserva en cada corrida: `descripcion`, `pantalla`,
// `tema` (íconos) y `motivo` (versión anterior). Si a una imagen le falta la descripción, el script la agrega
// con `descripcion` vacía y avisa: se escribe en catalogo.json, mirando la imagen, y se corre otra vez.
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const RAW = 'https://raw.githubusercontent.com/snieto-iaout/logosmunily/main/';
const leer = (r, def) => fs.existsSync(path.join(RAIZ, r)) ? JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8')) : def;
const caps = leer('scripts/capturas.json');
// Versión del dashboard de una captura: las que se tomaron otro día están en versiones_dashboard.
const versionDash = (ruta) => caps.versiones_dashboard?.[path.basename(ruta).replace(/_(es|en)\.png$/, '')] ?? caps.version_dashboard;
const anterior = leer('catalogo.json', { archivos: [] }).archivos;
const nfc = (r) => r.normalize('NFC'); // algunos nombres traen la tilde descompuesta
const deAntes = (ruta) => anterior.find((a) => nfc(a.ruta) === nfc(ruta));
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
    version: dash ? versionDash(ruta) : (rol === 'operativo' ? caps.version_operativo : caps.version_app),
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
    version: m.formato === 'laptop-celular' ? `dashboard ${versionDash(m.capturas.find((c) => c.includes('dashboard-admin')))}; app ${caps.version_app}` : (m.rol === 'operativo' ? caps.version_operativo : caps.version_app),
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

// Logos, íconos de la marca y versión anterior (screanshots munily/)
const IMAGEN = /\.(png|webp|jpe?g|svg)$/i;
for (const ruta of fs.readdirSync(RAIZ).filter((r) => IMAGEN.test(r))) {
  archivos.push({ ruta, tipo: 'logo', fecha: deAntes(ruta)?.fecha ?? '2026-06-24', origen: 'original de marca' });
}
for (const ruta of recorrer('ICONOS 3D Munily').filter((r) => IMAGEN.test(r))) {
  archivos.push({ ruta, tipo: 'icono-marca', tema: deAntes(ruta)?.tema ?? 'otros', fecha: deAntes(ruta)?.fecha ?? '2026-06-24', origen: 'original de marca' });
}
for (const ruta of recorrer('screanshots munily').filter((r) => IMAGEN.test(r))) {
  const p = deAntes(ruta) ?? {};
  archivos.push({
    ruta, tipo: 'version-anterior', plataforma: p.rol === 'administrador' && /computador/.test(ruta) ? 'web' : 'android',
    rol: p.rol ?? null, idioma: p.idioma ?? null, version: 'anterior (jun-2026)', fecha: '2026-06-25',
    origen: p.origen ?? 'mockup', motivo: p.motivo ?? '',
  });
}

// Lo escrito a mano se hereda del catálogo anterior
for (const a of archivos) {
  const p = deAntes(a.ruta);
  if (p?.pantalla) a.pantalla = p.pantalla;
  a.descripcion = p?.descripcion ?? '';
}
const sinDescripcion = archivos.filter((a) => !a.descripcion).map((a) => a.ruta);

const catalogo = {
  descripcion: 'Catálogo de todas las imágenes del repo de marca de Munily. Cada ruta se sirve en raw.githubusercontent.com con la base indicada.',
  base_raw: RAW,
  actualizado: new Date().toISOString().slice(0, 10),
  versiones: { app_residentes: caps.version_app, munily_operativo: caps.version_operativo, dashboard: caps.version_dashboard },
  total: archivos.length,
  archivos,
};
fs.writeFileSync(path.join(RAIZ, 'catalogo.json'), JSON.stringify(catalogo, null, 2) + '\n');

// README
const grupo = (f) => archivos.filter(f);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mesDe = (f) => `${MES[Number(f.slice(5, 7)) - 1]}-${f.slice(0, 4)}`;
const IDIOMA = { es: 'español', en: 'inglés' };
const ORIGEN = { captura: 'Captura real', mockup: 'Mockup armado con capturas', IA: 'Generada con IA', 'original de marca': 'Original de marca' };
const PLATAFORMA = { android: 'Android', web: 'Web', 'web + android': 'Web y Android' };
const PRODUCTO = { residente: 'App', operativo: 'Munily Operativo' };

// Frase final de la descripción: versión, fecha e idioma (o modelo, en las de IA)
function cola(a) {
  if (a.origen === 'IA') return ` Generado con IA (${a.modelo}), ${mesDe(a.fecha)}.`;
  if (a.tipo === 'version-anterior') return ` En ${IDIOMA[a.idioma]}.<br>**Versión anterior (jun-2026), sin reemplazo.** ${a.motivo}`;
  if (a.tipo === 'captura') return a.plataforma === 'web'
    ? ` Dashboard del ${a.fecha}, ${IDIOMA[a.idioma]}.` : ` ${PRODUCTO[a.rol]} ${a.version}, ${mesDe(a.fecha)}, ${IDIOMA[a.idioma]}.`;
  if (a.tipo === 'mockup') return a.formato === 'laptop-celular'
    ? ` Dashboard del ${a.fecha} y app ${caps.version_app}, ${IDIOMA[a.idioma]}.` : ` ${PRODUCTO[a.rol]} ${a.version}, ${mesDe(a.fecha)}, ${IDIOMA[a.idioma]}.`;
  return '';
}
const celda = (t) => String(t).replaceAll('|', '\\|');
function tabla(lista) {
  const conPantalla = lista.some((a) => a.pantalla);
  const filas = lista.map((a) => {
    const nombre = path.basename(a.ruta);
    const mini = `<a href="${enc(a.ruta)}"><img src="${enc(a.webp ?? a.ruta)}" width="80" alt=""></a>`;
    const c = [mini, `[${nombre.replace(/([\\_*[\]])/g, '\\$1')}](${enc(a.ruta)})`, celda((a.descripcion || '**Falta la descripción.**') + cola(a))];
    if (conPantalla) c.push([[PLATAFORMA[a.plataforma], a.rol].filter(Boolean).join(' · '), a.pantalla].filter(Boolean).map(celda).join('<br>'));
    c.push(a.tipo === 'version-anterior' && a.origen === 'captura' ? 'Captura; parece del diseño (hora 00:00 y datos de plantilla)' : ORIGEN[a.origen]);
    return `| ${c.join(' | ')} |`;
  });
  return [conPantalla ? '| Imagen | Archivo | Qué es | Plataforma, rol y pantalla | Origen |' : '| Imagen | Archivo | Qué es | Origen |',
    conPantalla ? '|:---:|---|---|---|---|' : '|:---:|---|---|---|', ...filas].join('\n');
}
const plegable = (titulo, lista) => lista.length
  ? `<details>\n<summary><b>${titulo}</b> (${lista.length})</summary>\n\n${tabla(lista)}\n\n</details>` : '';

const TEMAS = {
  seguridad: 'Seguridad y acceso', finanzas: 'Administración, finanzas y reportes', comunicacion: 'Comunicación',
  areas: 'Áreas comunes, deporte y ocio', servicios: 'Servicios, proveedores y entregas', edificios: 'Edificios, comunidades y personas',
  tecnologia: 'Mario, Maia y tecnología', estados: 'Estados y señales', otros: 'Sin clasificar',
};
const viejas = (roles) => grupo((a) => a.tipo === 'version-anterior' && roles.includes(a.rol));
const deApp = (app, titulo, roles) => [
  ...['es', 'en'].map((id) => plegable(`${titulo} en ${IDIOMA[id]}`, grupo((a) => a.tipo === 'captura' && a.app === app && a.idioma === id))),
  plegable('Versión anterior (jun-2026), sin reemplazo', viejas(roles)),
];
const FORMATOS = { circulo: 'Celular sobre un círculo azul, con tarjetas flotantes', 'laptop-celular': 'Portátil y celular', inclinado: 'Celular inclinado', solo: 'Celular de frente' };
const mks = grupo((a) => a.tipo === 'mockup');
const iconos = grupo((a) => a.tipo === 'icono-marca');
const otras = grupo((a) => a.tipo === 'version-anterior' && !['residente', 'operativo', 'administrador'].includes(a.rol));
const SECCIONES = [
  ['Logos', 'Es el único logo válido de Munily: la IA nunca lo genera.', [tabla(grupo((a) => a.tipo === 'logo'))], grupo((a) => a.tipo === 'logo').length],
  ['Íconos 3D', 'Los originales de la marca, de `ICONOS 3D Munily/`. Algunos nombres no describen el dibujo; la descripción lo dice.',
    Object.entries(TEMAS).map(([t, n]) => plegable(n, iconos.filter((a) => (TEMAS[a.tema] ? a.tema : 'otros') === t))), iconos.length],
  ['App de residentes', 'Capturas de la app que usan los residentes.', deApp('app-residentes', 'Capturas', ['residente']),
    grupo((a) => a.app === 'app-residentes').length + viejas(['residente']).length],
  ['Munily Operativo', 'Capturas de la app que usan los guardas.', deApp('munily-operativo', 'Capturas', ['operativo']),
    grupo((a) => a.app === 'munily-operativo').length + viejas(['operativo']).length],
  ['Dashboard', 'Capturas de la plataforma web de los administradores. Las anteriores incluyen Munily Financiero y el software contable.', deApp('dashboard-admin', 'Capturas', ['administrador']),
    grupo((a) => a.app === 'dashboard-admin').length + viejas(['administrador']).length],
  ['Mockups', 'Celulares y portátiles armados en código con las capturas de arriba. Fondo transparente, en PNG y WebP.',
    Object.entries(FORMATOS).map(([f, n]) => plegable(n, mks.filter((a) => a.formato === f))), mks.length],
  ['Imágenes de IA', 'Generadas con IA en el estilo de los íconos de la marca, en PNG y WebP. No llevan logos ni textos.',
    [['icono-3d', 'Íconos 3D'], ['ilustracion', 'Ilustraciones'], ['fondo', 'Fondos']].map(([t, n]) => plegable(n, grupo((a) => a.tipo === t))), grupo((a) => a.origen === 'IA').length],
  ...(otras.length ? [['Sin clasificar', 'Falta anotar el rol en `catalogo.json`.', [tabla(otras)], otras.length]] : []),
];
const ancla = (t) => t.toLowerCase().replaceAll(' ', '-');
const indice = SECCIONES.map(([t, , , c]) => `- [${t}](#${ancla(t)}) (${c})`).join('\n');
const cuerpo = SECCIONES.map(([t, intro, partes]) => `### ${t}\n\n${intro}\n\n${partes.filter(Boolean).join('\n\n')}`).join('\n\n');

const n = (f) => grupo(f).length;
const carpetasCapturas = [...new Set(archivos.filter((a) => a.tipo === 'captura').map((a) => a.ruta.split('/').slice(0, 3).join('/')))];
const plantilla = fs.readFileSync(path.join(RAIZ, 'scripts/README.plantilla.md'), 'utf8');
const readme = plantilla
  .replaceAll('{{RAW}}', RAW)
  .replaceAll('{{FECHA}}', catalogo.actualizado)
  .replaceAll('{{V_APP}}', caps.version_app)
  .replaceAll('{{V_OPERATIVO}}', caps.version_operativo)
  .replaceAll('{{V_DASHBOARD}}', caps.version_dashboard)
  .replaceAll('{{N_CAPTURAS}}', String(n((a) => a.tipo === 'captura')))
  .replaceAll('{{N_MOCKUPS}}', String(mks.length))
  .replaceAll('{{N_IA}}', String(n((a) => a.origen === 'IA')))
  .replaceAll('{{CARPETAS_CAPTURAS}}', carpetasCapturas.map((c) => `- \`${c}/\``).join('\n'))
  .replaceAll('{{N_TOTAL}}', String(archivos.length))
  .replaceAll('{{N_ANTERIORES}}', String(n((a) => a.tipo === 'version-anterior')))
  .replace('{{INDICE}}', () => indice)
  .replace('{{CATALOGO}}', () => cuerpo);
fs.writeFileSync(path.join(RAIZ, 'README.md'), readme);
console.log(`catalogo.json: ${archivos.length} archivos (capturas ${n((a) => a.tipo === 'captura')}, mockups ${mks.length}, IA ${n((a) => a.origen === 'IA')}); README.md escrito`);
if (sinDescripcion.length) console.warn(`FALTA la descripción de ${sinDescripcion.length} imagen(es); escríbela en catalogo.json y corre otra vez:\n  ${sinDescripcion.join('\n  ')}`);
