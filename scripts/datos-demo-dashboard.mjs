// Datos de ejemplo en el dashboard de UAT (PH demo «Bosques de San Juan - Marketing»), para que
// las capturas no salgan vacías, y cómo deshacerlos.
//
//   node --env-file=.env scripts/datos-demo-dashboard.mjs crear    [avisos|reservas|chat]…
//   node --env-file=.env scripts/datos-demo-dashboard.mjs deshacer [avisos|reservas|preregistros]…
//   node --env-file=.env scripts/datos-demo-dashboard.mjs ver      <ruta, p. ej. /#/app/reservations/v2>
//
// Sin módulos, hace todos. Cuenta: ADMIN_EMAIL / ADMIN_PASSWORD y DASHBOARD_UAT_URL del .env
// (nunca se imprimen). Solo para UAT y solo con datos ficticios.
//
// Qué crea (fechas en RESERVAS_FECHAS, por defecto las del 15-dic-2026):
//   avisos     2 avisos para «Todos»: «Novena de aguinaldos» y «Jornada de reciclaje».
//   reservas   3 reservas del Salón Social para la unidad t1-504, creadas por el administrador.
//   chat       un mensaje del administrador al residente demo (mario, t1-504).
// Qué deshace:
//   avisos       los archiva (pestaña «Archivados»; el dashboard no borra avisos publicados).
//   reservas     las cancela, con motivo.
//   preregistros rechaza los pre-registros pendientes de la unidad t1-505 (los crea la app,
//                ver scripts/datos-demo-app.md).
//   usuarios     deshabilita las cuentas demo aprobadas (USUARIOS_DEMO; por defecto «Camila Torres»).
// Lo que no se puede deshacer: los mensajes de chat, las llamadas de citofonía y las visitas
// que ya pasaron al historial.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE
  ?? 'C:/Users/sergi/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright-core';
const CHROMIUM = process.env.CHROMIUM_SIN_INTERFAZ
  ?? 'C:/Users/sergi/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const { chromium } = require(PLAYWRIGHT);

const BASE = process.env.DASHBOARD_UAT_URL;
if (!BASE || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  console.error('Faltan DASHBOARD_UAT_URL, ADMIN_EMAIL o ADMIN_PASSWORD en el .env'); process.exit(1);
}
const [accion = 'ver', ...resto] = process.argv.slice(2);
const OUT = 'tmp/datos-demo';
fs.mkdirSync(OUT, { recursive: true });

const AVISOS = [
  ['Novena de aguinaldos', 'Te invitamos a la novena de aguinaldos el miércoles 16 de diciembre a las 7:00 p. m. en el salón social. ¡Trae a tu familia!'],
  ['Jornada de reciclaje', 'El sábado 19 de diciembre, de 9:00 a. m. a 12:00 m., recibiremos material reciclable en el parqueadero de visitantes. Separa papel, plástico y vidrio.'],
];
// [día del calendario (nombre accesible del botón), franja, texto de la fila en la lista]
const RESERVAS = JSON.parse(process.env.RESERVAS_FECHAS ?? JSON.stringify([
  ['16 de diciembre de 2026', '10:00 AM', '16 dic 2026'],
  ['17 de diciembre de 2026', '3:00 PM', '17 dic 2026'],
  ['18 de diciembre de 2026', '9:00 AM', '18 dic 2026'],
]));
const UNIDAD = 'Unidad t1-504';
const CHAT = ['mario', 't1-504', 'Hola, Mario. Te confirmamos la reserva del salón social para el miércoles 16 de diciembre a las 10:00 a. m.'];
const UNIDAD_PREREGISTROS = 't1-505';

const crear = {
  avisos: () => AVISOS.flatMap(([asunto, cuerpo]) => [
    { ir: '/#/app/noticesv2' },
    { tocar: { css: 'div.pencil' }, esperar: 2 },
    { tocar: { css: 'ng-select:has-text("Enviar aviso a"), mat-form-field:has-text("Enviar aviso a")' }, esperar: 1.5 },
    { tocar: { texto: 'Todos' } }, { tecla: 'Escape' },
    { escribir: asunto, en: { css: 'input[formcontrolname="subject"]' } },
    { escribir: cuerpo, en: { css: 'div.fr-element' } },
    { tocar: { rol: 'button', nombre: 'Publicar' }, esperar: 2 },
    { tocar: { css: 'input[type="radio"]', n: 5 } }, // «Publicar ahora», sin programar
    { tocar: { rol: 'button', nombre: 'PUBLICAR' }, esperar: 4, volcar: `aviso-${asunto}` },
  ]),
  reservas: () => RESERVAS.flatMap(([dia, hora]) => [
    { ir: '/#/app/reservations/v2' },
    { tocar: { rol: 'button', nombre: 'Nueva reserva' }, esperar: 2 },
    { tocar: { texto: UNIDAD } }, { tocar: { rol: 'button', nombre: 'Continuar' }, esperar: 2 },
    { tocar: { rol: 'heading', nombre: 'Salón Social' } }, { tocar: { rol: 'button', nombre: 'Continuar' }, esperar: 2 },
    { tocar: { rol: 'textbox', nombre: 'Fecha de reservación *' }, esperar: 1.5 },
    { tocar: { rol: 'button', nombre: dia } }, { tocar: { rol: 'button', nombre: 'Guardar' }, esperar: 2 },
    { tocar: { rol: 'button', nombre: hora }, esperar: 1.5 },
    { tocar: { rol: 'button', nombre: 'Continuar' }, esperar: 1.5 },
    { tocar: { rol: 'button', nombre: 'Continuar' }, esperar: 1.5 },
    { tocar: { rol: 'button', nombre: 'Continuar' }, esperar: 2.5 },
    { tocar: { rol: 'button', nombre: 'Crear reserva' }, esperar: 4, volcar: `reserva-${dia}` },
  ]),
  chat: () => [
    { ir: '/#/app/dashboard', esperar: 3 },
    { tocar: { rol: 'button', nombre: 'Chats' }, esperar: 3 },
    { escribir: CHAT[0], en: { rol: 'textbox', nombre: 'Buscar o empezar un chat nuevo...' }, esperar: 2 },
    { tocar: { rol: 'heading', nombre: CHAT[1] }, esperar: 3 },
    { escribir: CHAT[2], en: { rol: 'textbox', nombre: 'Envía en mensaje' } },
    { tocar: { rol: 'button', nombre: 'send' }, esperar: 3, volcar: 'chat' },
  ],
};

const deshacer = {
  avisos: () => AVISOS.flatMap(([asunto]) => [
    { ir: '/#/app/noticesv2', esperar: 3 },
    { tocar: { texto: asunto, exacto: false }, esperar: 2 },
    { tocar: { css: 'img[src$="archive-2.svg"]' }, esperar: 1.5 },
    { tocar: { rol: 'button', nombre: 'Si' }, esperar: 3, volcar: `archivado-${asunto}` },
  ]),
  reservas: () => RESERVAS.flatMap(([, , fila]) => [
    { ir: '/#/app/reservations/v2', esperar: 4 },
    { tocar: { css: `:is(tr, [role=row], datatable-body-row):has-text("${fila}"):has-text("Aprobada") >> text=visibility` }, esperar: 2.5, volcar: `detalle-${fila}` },
    { tocar: { rol: 'button', nombre: 'Cancelar reserva' }, esperar: 2 },
    { escribir: 'Datos de ejemplo para capturas; se cancela al terminar.', en: { css: 'div.reservation-reason-modal__scrim div.ql-editor' } },
    { tocar: { rol: 'button', nombre: 'Cancelar reserva', dentro: 'div.reservation-reason-modal__scrim' }, esperar: 4, volcar: `cancelada-${fila}` },
  ]),
  preregistros: () => [
    { ir: '/#/app/registration', esperar: 4, volcar: 'preregistros-antes' },
    { repetir_mientras: `datatable-body-row:has-text("${UNIDAD_PREREGISTROS}")`, pasos: [
      { tocar: { css: `datatable-body-row:has-text("${UNIDAD_PREREGISTROS}") button.btn.btn-lg`, n: 2 }, esperar: 2 }, // papelera = rechazar
      { tocar: { rol: 'button', nombre: 'Si' }, esperar: 4 },
    ] },
    { volcar: 'preregistros-despues' },
  ],
  // usuarios: deshabilita las cuentas que se aprobaron para capturar el primer ingreso (USUARIOS_DEMO,
  // nombres separados por coma). Deshabilitar no borra: se vuelve a habilitar con el mismo interruptor.
  usuarios: () => (process.env.USUARIOS_DEMO ?? 'Camila Torres').split(',').flatMap((nombre) => [
    { ir: '/#/app/tenants', esperar: 4 },
    { tocar: { css: `datatable-body-row:has-text("${nombre.trim()}") div.toggle-wrapper` }, esperar: 2 },
    { tocar: { rol: 'button', nombre: 'Confirmar' }, esperar: 4, volcar: `deshabilitado-${nombre.trim()}` },
  ]),
};

const b = await chromium.launch({ executablePath: CHROMIUM });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-CO', timezoneId: 'America/Bogota' })).newPage();
const ocultar = (t) => t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '«correo»').replace(/\+?\d[\d\s().-]{8,}\d/g, '«teléfono»');
const loc = (s) => {
  let l;
  if (s.css) l = p.locator(s.css);
  else if (s.rol) l = p.getByRole(s.rol, { name: s.nombre, exact: s.exacto ?? true });
  else if (s.texto) l = p.getByText(s.texto, { exact: s.exacto ?? true });
  if (s.dentro) l = p.locator(s.dentro).locator(l);
  return s.n !== undefined ? l.nth(s.n) : l.first();
};
async function volcar(nombre) {
  const t = await p.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n'));
  const k = t.indexOf('\nmaria\n');
  console.log(`\n### ${nombre} ${await p.evaluate(() => location.hash)}\n${ocultar((k >= 0 ? t.slice(k + 7) : t).slice(0, 1500))}`);
  await p.screenshot({ path: `${OUT}/${nombre.replace(/[^\w-]+/g, '-')}.png` });
}
async function correr(pasos) {
  for (const s of pasos) {
    if (s.repetir_mientras) {
      for (let i = 0; i < 10 && await p.locator(s.repetir_mientras).count(); i++) await correr(s.pasos);
      continue;
    }
    if (s.ir) { await p.goto(new URL(s.ir, BASE).href); await p.waitForTimeout(4000); }
    if (s.tocar) await loc(s.tocar).click({ timeout: 10000 });
    if (s.escribir !== undefined) { const l = loc(s.en); await l.click(); await l.pressSequentially(s.escribir, { delay: 20 }); }
    if (s.tecla) await p.keyboard.press(s.tecla);
    await p.waitForTimeout((s.esperar ?? 1.2) * 1000);
    if (s.volcar) await volcar(s.volcar);
  }
}

await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.locator('input[type="email"], input[name*="mail" i]').first().fill(process.env.ADMIN_EMAIL);
const clave = p.locator('input[type="password"]').first();
if (!(await clave.isVisible().catch(() => false))) { await p.getByRole('button', { name: /^(continuar|continue)$/i }).first().click(); await clave.waitFor(); }
await clave.fill(process.env.ADMIN_PASSWORD);
await p.getByRole('button', { name: /^(iniciar sesi[oó]n|ingresar|continuar)$/i }).first().click();
await p.waitForTimeout(7000);
let codigo = 0;
try {
  if (accion === 'ver') { await correr([{ ir: resto[0] ?? '/#/app/dashboard', esperar: 3, volcar: 'ver' }]); }
  else {
    const tabla = accion === 'crear' ? crear : accion === 'deshacer' ? deshacer : null;
    if (!tabla) throw new Error(`acción desconocida: ${accion}`);
    for (const m of resto.length ? resto : Object.keys(tabla)) {
      if (!tabla[m]) throw new Error(`módulo desconocido para ${accion}: ${m}`);
      console.log(`== ${accion} ${m}`);
      await correr(tabla[m]());
    }
  }
} catch (e) {
  codigo = 1;
  console.log('ERROR:', e.message.split('\n')[0]);
  await volcar('error');
}
await b.close();
process.exit(codigo);
