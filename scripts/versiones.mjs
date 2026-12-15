// Lista las APK cargadas en BrowserStack (App Automate, App Live y Maestro) y los modelos
// del gateway nan. Solo lee. Uso: node --env-file=.env scripts/versiones.mjs
const u = process.env.BROWSERSTACK_USERNAME, k = process.env.BROWSERSTACK_ACCESS_KEY;
const auth = 'Basic ' + Buffer.from(`${u}:${k}`).toString('base64');
const urls = [
  'https://api-cloud.browserstack.com/app-automate/recent_apps',
  'https://api-cloud.browserstack.com/app-live/recent_apps',
  'https://api-cloud.browserstack.com/app-automate/maestro/v2/apps',
];
for (const url of urls) {
  try {
    const r = await fetch(url, { headers: { Authorization: auth } });
    const t = await r.text();
    let j; try { j = JSON.parse(t); } catch { j = t; }
    const lista = Array.isArray(j) ? j : (j.apps ?? j);
    console.log(`\n== ${url} (${r.status})`);
    if (Array.isArray(lista)) {
      for (const a of lista) {
        console.log([a.app_name, a.app_version, a.custom_id, a.uploaded_at, a.expiry ?? a.expires_at ?? ''].join(' | '));
      }
    } else console.log(JSON.stringify(lista).slice(0, 400));
  } catch (e) { console.log(url, 'ERROR', e.message); }
}
const r = await fetch('https://api.nan.builders/v1/models', { headers: { Authorization: `Bearer ${process.env.NAN_API_KEY}` } });
const j = await r.json();
console.log(`\n== nan /models (${r.status})`);
for (const m of j.data ?? []) console.log(m.id, m.type ?? m.object ?? '', m.owned_by ?? '');
