// Hoja de contacto para revisar capturas de un vistazo.
// Uso: node scripts/hoja.mjs <salida.png> <ancho_celda> <img1> <img2> …   (hasta 6 por fila)
import { spawnSync } from 'node:child_process';
const [, , salida, ancho, ...imgs] = process.argv;
const W = Number(ancho) || 270;
const porFila = Math.min(6, imgs.length);
const filas = Math.ceil(imgs.length / porFila);
const H = Math.round(W * Number(process.env.HOJA_RATIO ?? 2340 / 1080));
let f = '';
imgs.forEach((_, i) => {
  f += `color=0xdddddd:s=${W}x${H}[b${i}];[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease[s${i}];[b${i}][s${i}]overlay=(W-w)/2:(H-h)/2:shortest=1[v${i}];`;
});
const total = porFila * filas;
for (let i = imgs.length; i < total; i++) f += `color=white:s=${W}x${H},trim=end_frame=1[v${i}];`;
const layout = Array.from({ length: total }, (_, i) => `${(i % porFila) * W}_${Math.floor(i / porFila) * H}`).join('|');
f += Array.from({ length: total }, (_, i) => `[v${i}]`).join('') + `xstack=inputs=${total}:layout=${layout}`;
const args = ['-loglevel', 'error', '-y', ...imgs.flatMap((x) => ['-i', x]), '-filter_complex', f, '-frames:v', '1', salida];
const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
process.exit(r.status ?? 1);
