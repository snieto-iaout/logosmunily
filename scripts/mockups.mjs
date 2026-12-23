// Arma los mockups con capturas reales (nunca pantallas generadas por IA) y los renderiza con
// Playwright a PNG con fondo transparente + WebP. Los marcos (celular y portátil) se dibujan en CSS.
//
//   node scripts/mockups.mjs [AAAA-MM] [nombre…]
//
// Lee scripts/mockups.json. Salida: mockups/<AAAA-MM>/<rol>-<modulo>-<formato>_<idioma>.{png,webp}
// y tmp/mockups/mockups.json (lista para el catálogo). Requiere ffmpeg en el PATH.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE
  ?? 'C:/Users/sergi/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright-core';
const CHROMIUM = process.env.CHROMIUM_SIN_INTERFAZ
  ?? 'C:/Users/sergi/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const { chromium } = require(PLAYWRIGHT);

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const MES = process.argv[2] && /^\d{4}-\d{2}$/.test(process.argv[2]) ? process.argv[2] : new Date().toISOString().slice(0, 7);
const SOLO = process.argv.slice(2).filter((a) => !/^\d{4}-\d{2}$/.test(a));
const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'scripts/mockups.json'), 'utf8'));
const SALIDA = path.join(RAIZ, 'mockups', MES);
const TMP = path.join(RAIZ, 'tmp/mockups');
fs.mkdirSync(SALIDA, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const AZUL = '#3888E8';
const AP = 1080, AL = 2340; // tamaño de las capturas de la app
const url = (rel) => pathToFileURL(path.join(RAIZ, rel)).href;

function celular(img, ancho, extra = '') {
  const alto = Math.round(ancho * AL / AP);
  const b = Math.round(ancho * 0.035); // bisel
  const r = Math.round(ancho * 0.13);
  return `
  <div class="cel" style="width:${ancho + 2 * b}px;height:${alto + 2 * b}px;border-radius:${r}px;padding:${b}px;${extra}">
    <span class="boton" style="width:${Math.round(b * 0.35)}px;right:-${Math.round(b * 0.35)}px;top:${Math.round(alto * 0.17)}px;height:${Math.round(alto * 0.08)}px"></span>
    <span class="boton" style="width:${Math.round(b * 0.35)}px;right:-${Math.round(b * 0.35)}px;top:${Math.round(alto * 0.28)}px;height:${Math.round(alto * 0.13)}px"></span>
    <div class="pantalla" style="border-radius:${r - b}px;background-image:url('${img}')">
      <span class="camara" style="width:${Math.round(ancho * 0.038)}px;height:${Math.round(ancho * 0.038)}px;top:${Math.round(ancho * 0.022)}px"></span>
    </div>
  </div>`;
}

function tarjeta(img, recorte, ancho, estilo) {
  const [x1, y1, x2, y2] = recorte;
  const s = ancho / (x2 - x1);
  return `<div class="tarjeta" style="width:${ancho}px;height:${Math.round((y2 - y1) * s)}px;
    background-image:url('${img}');background-size:${Math.round(AP * s)}px auto;
    background-position:-${Math.round(x1 * s)}px -${Math.round(y1 * s)}px;${estilo}"></div>`;
}

function portatil(img, ancho) {
  const alto = Math.round(ancho * 10 / 16);
  const b = Math.round(ancho * 0.022);
  return `
  <div class="portatil" style="width:${ancho + 2 * b}px">
    <div class="tapa" style="padding:${b}px;border-radius:${Math.round(b * 1.4)}px ${Math.round(b * 1.4)}px 0 0">
      <span class="camara" style="width:${Math.round(b * 0.4)}px;height:${Math.round(b * 0.4)}px;top:${Math.round(b * 0.3)}px"></span>
      <div class="pantalla-pc" style="width:${ancho}px;height:${alto}px;background-image:url('${img}')"></div>
    </div>
    <div class="base" style="height:${Math.round(ancho * 0.03)}px;margin:0 -${Math.round(ancho * 0.07)}px"></div>
  </div>`;
}

const CSS = `
  html,body{margin:0;background:transparent}
  #lienzo{position:relative;overflow:hidden}
  .cel{position:absolute;box-sizing:content-box;background:#0d0e12;
    box-shadow:inset 0 0 0 3px #3a3b42, 0 40px 70px rgba(10,30,70,.35), 0 10px 20px rgba(10,30,70,.25)}
  .cel .pantalla{position:relative;width:100%;height:100%;background-size:100% 100%;overflow:hidden}
  .camara{position:absolute;left:50%;transform:translateX(-50%);border-radius:50%;background:#050507;box-shadow:inset 0 0 0 2px #22232a}
  .boton{position:absolute;width:6px;border-radius:3px;background:#22232a}
  .tarjeta{position:absolute;background-repeat:no-repeat;background-color:#fff;border-radius:22px;
    box-shadow:0 24px 50px rgba(10,30,70,.30), 0 6px 14px rgba(10,30,70,.18)}
  .circulo{position:absolute;border-radius:50%;background:${AZUL}}
  .portatil{position:absolute}
  .tapa{position:relative;background:#0d0e12;box-shadow:inset 0 0 0 3px #3a3b42}
  .pantalla-pc{background-size:100% 100%}
  .base{background:linear-gradient(#d9dce2,#a9adb6);border-radius:0 0 18px 18px;box-shadow:0 30px 50px rgba(10,30,70,.30)}
`;

function html(m) {
  const app = cfg.app;
  const img = url(path.join(app, m.captura));
  let ancho, alto, cuerpo;
  if (m.formato === 'circulo') {
    ancho = 1600; alto = 1600;
    const cw = 560, ch = Math.round(cw * AL / AP);
    const tar = (m.tarjetas ?? []).map((t, i) => tarjeta(img, t, 640,
      i === 0 ? `left:70px;top:${Math.round(alto * 0.27)}px;transform:rotate(-3deg)`
              : `right:60px;top:${Math.round(alto * 0.62)}px;transform:rotate(3deg)`)).join('');
    cuerpo = `<div class="circulo" style="width:1300px;height:1300px;left:150px;top:150px"></div>
      ${celular(img, cw, `left:${(ancho - cw) / 2 - 20}px;top:${(alto - ch) / 2 - 20}px`)}${tar}`;
  } else if (m.formato === 'inclinado') {
    ancho = 1300; alto = 1700;
    const cw = 600, ch = Math.round(cw * AL / AP);
    cuerpo = `<div style="position:absolute;inset:0;perspective:2400px">
      ${celular(img, cw, `left:${(ancho - cw) / 2 - 20}px;top:${(alto - ch) / 2 - 20}px;transform:rotateY(-22deg) rotateX(8deg) rotateZ(-6deg)`)}</div>`;
  } else if (m.formato === 'solo') {
    [ancho, alto] = m.lienzo ?? [900, 1600];
    const cw = m.celular ?? 620, ch = Math.round(cw * AL / AP);
    // sin sombra, el celular va centrado; su marco mide el ancho de la pantalla más cuatro biseles
    const b = Math.round(cw * 0.035);
    cuerpo = m.sombra === false
      ? celular(img, cw, `left:${Math.round((ancho - cw) / 2) - 2 * b}px;top:${Math.round((alto - ch) / 2) - 2 * b}px;box-shadow:inset 0 0 0 3px #3a3b42`)
      : celular(img, cw, `left:${(ancho - cw) / 2 - 22}px;top:${(alto - ch) / 2 - 40}px`);
  } else if (m.formato === 'laptop-celular') {
    ancho = 2400; alto = 1500;
    const pc = url(path.join(cfg.dashboard, m.idioma, m.pantalla));
    const cw = 400, ch = Math.round(cw * AL / AP);
    cuerpo = `<div style="position:absolute;left:470px;top:180px">${portatil(pc, 1700)}</div>
      ${celular(img, cw, `left:120px;top:${alto - ch - 120}px`)}`;
  } else throw new Error(`formato desconocido: ${m.formato}`);
  return { ancho, alto, doc: `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head>
    <body><div id="lienzo" style="width:${ancho}px;height:${alto}px">${cuerpo}</div></body></html>` };
}

const nombre = (m) => `${m.rol}-${m.modulo}-${m.formato}_${m.idioma}`;
const lista = cfg.mockups.filter((m) => !SOLO.length || SOLO.includes(nombre(m)));
const navegador = await chromium.launch({ executablePath: CHROMIUM });
const hechos = [];
try {
  for (const m of lista) {
    const n = nombre(m);
    const { ancho, alto, doc } = html(m);
    const pag = path.join(TMP, `${n}.html`);
    fs.writeFileSync(pag, doc);
    const page = await navegador.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(pag).href);
    await page.waitForFunction(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const crudo = path.join(TMP, `${n}.png`);
    await page.locator('#lienzo').screenshot({ path: crudo, omitBackground: true });
    await page.close();
    const png = path.join(SALIDA, `${n}.png`);
    const webp = path.join(SALIDA, `${n}.webp`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', crudo, '-compression_level', '100', png]);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', crudo, '-c:v', 'libwebp', '-pix_fmt', 'yuva420p', '-quality', '90', webp]);
    const capturas = [path.posix.join(cfg.app, m.captura)];
    if (m.pantalla) capturas.unshift(path.posix.join(cfg.dashboard, m.idioma, m.pantalla));
    hechos.push({ archivo: path.relative(RAIZ, png).replaceAll('\\', '/'), webp: path.relative(RAIZ, webp).replaceAll('\\', '/'), ...m, capturas, ancho, alto,
      mb: +(fs.statSync(png).size / 1048576).toFixed(2) });
    console.log(`${n}  ${ancho}×${alto}  ${hechos.at(-1).mb} MB`);
  }
} finally {
  await navegador.close();
}
const previo = fs.existsSync(path.join(TMP, 'mockups.json')) && SOLO.length
  ? JSON.parse(fs.readFileSync(path.join(TMP, 'mockups.json'), 'utf8')).filter((h) => !hechos.some((x) => x.archivo === h.archivo)) : [];
fs.writeFileSync(path.join(TMP, 'mockups.json'), JSON.stringify([...previo, ...hechos], null, 2));
console.log(`${hechos.length} mockups en ${path.relative(RAIZ, SALIDA)}`);
