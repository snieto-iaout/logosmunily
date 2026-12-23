# Datos de ejemplo en la app (UAT)

Para que las capturas de la app de residentes y de Munily Operativo no salgan vacías. Solo en UAT,
PH demo «Bosques de San Juan - Marketing» (código 1561), con datos ficticios. Las cuentas salen del
`.env` por su prefijo (`RESIDENTE`, `GUARDIA`, `ADMIN`); nunca se escriben en un archivo.

Requisitos: una instancia de Limrun Android con las dos APK, el túnel adb abierto, la pantalla
estándar (1080 × 2340 a 420) y las herramientas del proyecto de videos del Centro de Ayuda
(`pruebas/grabacion/preparar.sh`, `tocar.mjs` y `grabar-flujo.mjs`). Los flujos de
`scripts/flujos-datos-demo/` se corren con `grabar-flujo.mjs <serial> <flujo.json> <carpeta>`.

## Orden

1. **Dashboard** (`node --env-file=.env scripts/datos-demo-dashboard.mjs crear`): 2 avisos,
   3 reservas aprobadas del Salón Social para t1-504 y un mensaje de la administración al residente.
2. **Contactos del emulador:** `bash scripts/contactos-demo.sh` (6 contactos ficticios,
   +57 300 000 0001…0006).
3. **Residente** (`preparar.sh … residente RESIDENTE`): 4 FastPass para hoy, uno por contacto
   (`fastpass-laura.json`, cambiando el contacto). «Registrar» crea la invitación; UAT no envía
   mensajes reales.
4. **Pre-registros:** desde la app, «Empezar» (o el selector de unidad → «Asociar nueva cuenta»)
   con un correo desechable, el código 1561, un nombre ficticio y la unidad t1-505. Quedan
   pendientes en «Aprobar usuarios».
5. **Guarda** (`preparar.sh … guarda GUARDIA`):
   - «Visitas» → buscar t1-504 → «Dejar pasar» → «Completar registro» → «Escribir datos
     manualmente» con un documento ficticio → «Dejar pasar». Con eso la visita queda adentro.
   - «Historial» → la visita → «Marcar salida», para que alguna pase al historial.
   - `citofonia-guarda.json` dos veces (llama a t1-504 y cuelga cerrando la app).
   - `chat-guarda-enviar.json` desde la conversación con el residente.
6. **Residente otra vez:** `chat-residente.json` responde al guarda y a la administración.
7. **Primer ingreso:** aprobar un pre-registro en el dashboard; llega un correo con una clave
   temporal. Guárdala solo en el `.env` (`NUEVO_EMAIL` / `NUEVO_PASSWORD`) y entra con ella.
8. **PQRS** (residente, pestaña «PQRS» → «Crear PQRS»): una petición, una queja, un reclamo y una
   sugerencia. En el dashboard, «Tickets»: la petición, resuelta; la queja, en proceso; el reclamo,
   con un comentario y en espera; la sugerencia, sin tocar. La app muestra «En proceso» y «En
   espera» igual: «EN CURSO». Captura el mismo día: con el tiempo pasan a «EXPIRADO».
   Para el inglés, cambia el idioma dentro de la app (Menú → Configuraciones → Idioma).

## Deshacer (al terminar las capturas)

- `node --env-file=.env scripts/datos-demo-dashboard.mjs deshacer` archiva los avisos, cancela las
  reservas, rechaza los pre-registros pendientes de t1-505 y deshabilita la cuenta aprobada
  (`USUARIOS_DEMO`).
- FastPass que sigan pendientes: `deshacer-fastpass-valentina.json` (cambiando el nombre) llega
  hasta «¿Seguro que quieres cancelar esta visita?»; se confirma mirando la pantalla.
- Visitas que sigan adentro: «Marcar salida» desde el guarda.
- PQRS: en el dashboard, «Marcar resuelto» y «Cerrar» en cada una (antes, «Reanudar» si está en
  espera, o «Asignar» e «Iniciar trabajo» si es nueva). Quedan en la lista como cerradas.
- **No se pueden borrar:** los mensajes de chat, las llamadas de citofonía, las PQRS (solo se
  cierran) y las visitas que ya pasaron al historial.
- Borra la instancia de Limrun y los dos assets; `lim android list` y `lim asset list` vacíos.
