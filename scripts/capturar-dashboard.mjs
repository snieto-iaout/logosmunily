// Captura cada módulo del dashboard de administradores con Playwright (Chromium),
// viewport 1440 × 900 y deviceScaleFactor 2, con la cuenta demo de administrador de UAT.
//
//   node --env-file=.env scripts/capturar-dashboard.mjs --reconocer            # lista el menú
//   node --env-file=.env scripts/capturar-dashboard.mjs <carpeta> [es|en]      # captura
//
// Credenciales: ADMIN_EMAIL / ADMIN_PASSWORD y DASHBOARD_UAT_URL del .env (nunca se imprimen).
// Solo navega: no toca nada que cree, guarde, envíe, borre ni exporte.
// Antes de cada captura difumina correos, teléfonos y la cuenta en pantalla, y cierra
// avisos (toasts) y banners.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE
  ?? 'C:/Users/sergi/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright-core';
const CHROMIUM = process.env.CHROMIUM_SIN_INTERFAZ
  ?? 'C:/Users/sergi/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const { chromium } = require(PLAYWRIGHT);

const URL_BASE = process.env.DASHBOARD_UAT_URL;
if (!URL_BASE) { console.error('Falta DASHBOARD_UAT_URL en el .env'); process.exit(1); }
const reconocer = process.argv.includes('--reconocer');
const carpeta = reconocer ? 'tmp/dashboard-reco' : process.argv[2];
const idioma = process.argv[3] ?? 'es';
if (!carpeta) { console.error('Uso: … capturar-dashboard.mjs <carpeta> [es|en] | --reconocer'); process.exit(1); }
fs.mkdirSync(carpeta, { recursive: true });

// Módulos: [nombre de archivo, sección del acordeón (o null), botón del menú]
// El nombre del botón se busca en español y en inglés.
const MODULOS = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), 'dashboard-modulos.json'), 'utf8'));

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const PROHIBIDO = /^(crear|guardar|enviar|eliminar|borrar|exportar|descargar|publicar|aprobar|rechazar|bloquear|cerrar sesi[oó]n|log ?out|save|send|delete|export|download|publish|approve|reject|create)/i;

async function login(page) {
  const correo = process.env.ADMIN_EMAIL;
  const clave = process.env.ADMIN_PASSWORD;
  if (!correo || !clave) throw new Error('Faltan ADMIN_EMAIL / ADMIN_PASSWORD en el .env');
  const campoCorreo = page.locator('input[type="email"], input[name*="mail" i], input[id*="mail" i], input[name*="user" i]').first();
  const campoClave = page.locator('input[type="password"]').first();
  await campoCorreo.waitFor({ state: 'visible', timeout: 30000 });
  await campoCorreo.fill(correo);
  if (!(await campoClave.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /^(continuar|siguiente|continue|next)$/i }).first().click();
    await campoClave.waitFor({ state: 'visible', timeout: 20000 });
  }
  await campoClave.fill(clave);
  await page.getByRole('button', { name: /^(iniciar sesi[oó]n|ingresar|entrar|continuar|login|log in|sign in|acceder)$/i }).first().click();
  await page.waitForFunction(() => !document.querySelector('input[type="password"]'), null, { timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  console.log('sesión iniciada');
}

// Difumina correos y teléfonos (y la cuenta) que aparezcan como texto o en inputs.
async function privacidad(page) {
  await page.evaluate(() => {
    const correo = /[\w.+-]+@[\w-]+\.[\w.]+/;
    const telefono = /(\+?\d[\d\s().-]{7,}\d)/;
    const marcar = (el) => { el.style.filter = 'blur(6px)'; el.dataset.difuminado = '1'; };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (!t || !n.parentElement) continue;
      if (correo.test(t)) marcar(n.parentElement);
      else if (telefono.test(t) && /^[+\d\s().-]+$/.test(t.match(telefono)[0]) && t.replace(/\D/g, '').length >= 9
        && !/\d{1,2}[/:]\d{2}/.test(t) && !/[$€]|usd|cop/i.test(t)) marcar(n.parentElement);
    }
    const direccion = /\b(cra|carrera|calle|cl|av|avenida|transversal|diagonal|kr)\.?\s*\d/i;
    document.querySelectorAll('input, textarea').forEach((i) => { if (correo.test(i.value) || direccion.test(i.value)) marcar(i); });
    document.querySelectorAll('.gm-style, agm-map, google-map, [class*="map-container"]').forEach(marcar);
  });
}

async function limpiar(page) {
  // Toasts, snackbars y banners (Material, ngx-toastr) y el aviso de Froala sin licencia.
  await page.addStyleTag({ content: `.toast-container, #toast-container, .mat-mdc-snack-bar-container, .mat-snack-bar-container,
    .cdk-overlay-container .mat-mdc-snack-bar-container, .fr-wrapper > div:first-child a[href*="froala"] { display: none !important; }` }).catch(() => {});
  await page.mouse.move(1430, 890);
}

async function esperarCarga(page) {
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('.spinner, .loading, mat-spinner, mat-progress-spinner, .ngx-spinner-overlay, [class*="skeleton"]'),
    null, { timeout: 15000 }).catch(() => {});
  // Imágenes (fotos de áreas, avatares) y gráficas con animación.
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 }).catch(() => {});
  await espera(2500);
}

async function abrir(page, seccion, boton, esPaso = false) {
  const nombres = Array.isArray(boton) ? boton : [boton];
  for (const nombre of nombres) {
    if (esPaso && PROHIBIDO.test(nombre)) throw new Error(`bloqueado: ${nombre}`);
    let b = page.getByRole('button', { name: nombre, exact: true }).first();
    if (!(await b.isVisible().catch(() => false)) && seccion) {
      for (const s of (Array.isArray(seccion) ? seccion : [seccion])) {
        const sec = page.getByRole('button', { name: s, exact: true }).first();
        if (await sec.isVisible().catch(() => false)) { await sec.click(); await espera(600); break; }
      }
      b = page.getByRole('button', { name: nombre, exact: true }).first();
    }
    if (!(await b.isVisible().catch(() => false))) b = page.getByRole('link', { name: nombre, exact: true }).first();
    if (await b.isVisible().catch(() => false)) { await b.click(); return nombre; }
  }
  return null;
}

// Menú de la cuenta (arriba a la derecha) → Idioma → English / Español.
async function cambiarIdioma(page, destino) {
  await page.getByText(process.env.DASHBOARD_NOMBRE_CUENTA ?? 'maria', { exact: true }).first().click();
  await espera(1200);
  const menuIdioma = page.getByText('Idioma', { exact: true }).or(page.getByText('Language', { exact: true }));
  await menuIdioma.first().click();
  await espera(1200);
  const o = page.getByText(destino === 'en' ? 'English' : 'Español', { exact: true }).last();
  await o.waitFor({ state: 'visible', timeout: 8000 });
  await o.click();
  await espera(1500);
  const conf = page.getByRole('button', { name: /^(s[ií]|yes|aceptar|accept|ok|confirmar|confirm)$/i }).first();
  if (await conf.isVisible().catch(() => false)) await conf.click();
  await esperarCarga(page);
  await page.keyboard.press('Escape').catch(() => {});
  console.log('idioma del dashboard:', destino);
}

const navegador = await chromium.launch({ executablePath: CHROMIUM, headless: true });
const contexto = await navegador.newContext({
  viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2,
  locale: idioma === 'en' ? 'en-US' : 'es-CO', timezoneId: 'America/Bogota',
});
const page = await contexto.newPage();
try {
  await page.goto(URL_BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await login(page);
  await esperarCarga(page);
  if (idioma === 'en') await cambiarIdioma(page, 'en');
  if (reconocer) {
    const botones = await page.evaluate(() => [...document.querySelectorAll('nav button, aside button, nav a, aside a, [class*="sidebar"] button, [class*="menu"] button')]
      .map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ')).filter(Boolean));
    console.log('MENÚ:', JSON.stringify([...new Set(botones)]));
    const enc = await page.evaluate(() => [...document.querySelectorAll('header button, header a, [class*="header"] button, [class*="toolbar"] button')]
      .map((b) => (b.innerText || b.getAttribute('aria-label') || b.title || '').trim().replace(/\s+/g, ' ')).filter(Boolean));
    console.log('ENCABEZADO:', JSON.stringify([...new Set(enc)]));
    console.log('VERSIÓN:', JSON.stringify(await page.evaluate(() => (document.body.innerText.match(/v(?:ersi[oó]n)?\s?\d+\.\d+(?:\.\d+)?/gi) ?? []).slice(0, 5))));
    await privacidad(page);
    await page.screenshot({ path: path.join(carpeta, 'inicio.png') });
    // Menú de la cuenta: ¿hay cambio de idioma?
    await page.getByText('maria', { exact: true }).first().click().catch(() => {});
    await espera(1500);
    const opciones = await page.evaluate(() => [...document.querySelectorAll('.cdk-overlay-container *, [role="menu"] *, .dropdown-menu *')]
      .map((b) => (b.innerText || '').trim().replace(/\s+/g, ' ')).filter((t) => t && t.length < 60));
    console.log('MENÚ CUENTA:', JSON.stringify([...new Set(opciones)].map((t) => t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '«correo»'))));
    await privacidad(page);
    await page.screenshot({ path: path.join(carpeta, 'menu-cuenta.png') });
  } else {
    for (const m of MODULOS.modulos) {
      if (m.solo && m.solo !== idioma) continue;
      if (process.env.SOLO && !process.env.SOLO.split(',').includes(m.archivo)) continue;
      if (m.boton) {
        await page.goto(URL_BASE, { waitUntil: 'domcontentloaded' });
        await esperarCarga(page);
        const usado = await abrir(page, m.seccion ?? null, m.boton);
        if (!usado) { console.log(`NO ENCONTRADO: ${m.archivo}`); continue; }
      }
      for (const paso of m.pasos ?? []) { await abrir(page, null, paso, true); await espera(800); }
      // abrir_texto: abre un elemento de la lista (un chat, un aviso) para que la captura no salga vacía.
      for (const t of m.abrir_texto ?? []) {
        if (PROHIBIDO.test(t)) throw new Error(`bloqueado: ${t}`);
        const el = page.getByText(t, { exact: false }).first();
        if (await el.waitFor({ state: "visible", timeout: 10000 }).then(() => true, () => false)) { await el.click(); await espera(2000); } else console.log(`sin "${t}" en ${m.archivo}`);
      }
      await esperarCarga(page);
      await limpiar(page);
      await privacidad(page);
      const salida = path.join(carpeta, `${m.archivo}_${idioma}.png`);
      await page.screenshot({ path: salida });
      console.log('captura', salida, page.url().replace(URL_BASE, ''));
    }
    if (idioma === 'en') {
      await page.goto(URL_BASE, { waitUntil: 'domcontentloaded' });
      await esperarCarga(page);
      await cambiarIdioma(page, 'es');
    }
  }
} finally {
  await navegador.close();
}
