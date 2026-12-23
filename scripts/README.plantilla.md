# Munily · recursos de marca

Logos, íconos 3D, capturas de la app y del dashboard, mockups e imágenes generadas para Munily.

> **Los archivos de este repo se enlazan por su URL raw** desde correos de n8n, munily.com y otras
> piezas. **No se renombra ni se sobrescribe nada:** lo nuevo va siempre en carpetas nuevas, con la
> fecha en el nombre. Solo se borra una imagen cuando ya tiene reemplazo y se cambiaron sus enlaces.

**URL raw base:** `{{RAW}}` + la ruta del archivo (con los espacios como `%20`). Ejemplo:
`{{RAW}}munily-logo-positive.png`

Última actualización: **{{FECHA}}** · {{N_TOTAL}} imágenes. Cada una está en el catálogo de abajo y en
[`catalogo.json`](catalogo.json), con su descripción, tipo, plataforma, rol, idioma, versión, fecha y
origen (y el modelo y el prompt en las de IA).

## Índice del catálogo

{{INDICE}}

Más abajo: [carpetas](#carpetas) · [versiones](#versiones) · [capturas retiradas](#capturas-retiradas) ·
[cómo regenerar](#cómo-regenerar) · [pendiente](#pendiente)

## Catálogo

La miniatura y el nombre abren el archivo. Para usar una imagen en un correo o una página, arma su URL
con la base de arriba. Las secciones largas se abren con un clic.

{{CATALOGO}}

## Carpetas

| Carpeta | Qué tiene |
|---|---|
| `munily-logo-positive.png`, `munily-logo-negative.png` | Logo oficial (positivo para fondo claro, negativo para fondo azul). Es el único logo válido: la IA nunca lo genera. |
| `ICONOS 3D Munily/` | Íconos 3D originales de la marca. Ojo: algunos nombres no describen el dibujo (`Pool.png` es una bola de billar y `Admin.png` es de pagos). |
| `screanshots munily/` | Las {{N_ANTERIORES}} imágenes de junio de 2026 que no tienen reemplazo (ver «Capturas retiradas»). |
| `capturas/AAAA-MM_v<versión>/app-residentes/{es,en}/` | Capturas de la app de residentes (Android, 1080 × 2340, barra de estado limpia a las 9:41). |
| `capturas/AAAA-MM_v<versión>/munily-operativo/{es,en}/` | Capturas de Munily Operativo, la app de guardas. |
| `capturas/AAAA-MM_<versión o fecha>/dashboard-admin/{es,en}/` | Capturas del dashboard web de administradores (1440 × 900 a 2×: 2880 × 1800). |
| `mockups/AAAA-MM/` | Mockups armados en código con capturas reales, PNG transparente + WebP. |
| `generados-ia/AAAA-MM/iconos-3d/` | Íconos 3D generados con IA en el estilo de `ICONOS 3D Munily/` (512 × 512, transparentes). |
| `generados-ia/AAAA-MM/ilustraciones/` | Escenas 3D (1024 × 1024, transparentes). |
| `generados-ia/AAAA-MM/fondos/` | Fondos abstractos azules (1920 × 1080). |
| `scripts/` | Los scripts que generan todo lo anterior (ver «Cómo regenerar»). |
| `catalogo.json` | Los datos de este catálogo, con la descripción de cada imagen. |

Carpetas de capturas de esta actualización:

{{CARPETAS_CAPTURAS}}

Los nombres van en minúscula, sin tildes ni espacios: `<rol>-<módulo>[-<detalle>]_<idioma>.png`
(por ejemplo `residente-fastpass-datos-de-ingreso_es.png`). Los mockups añaden el formato:
`residente-inicio-circulo_es.png`.

## Versiones

| Producto | Versión |
|---|---|
| App de residentes (`com.munily.movil`) | {{V_APP}} (UAT) |
| Munily Operativo (`com.munily.mobile.guard`) | {{V_OPERATIVO}} (UAT) |
| Dashboard de administradores | {{V_DASHBOARD}} |

Todo sale del ambiente UAT, con cuentas demo y el PH de prueba «Bosques de San Juan - Marketing».
Los datos que se ven son ficticios; el teléfono, los correos, la dirección y el mapa de la
comunidad van difuminados.

## Capturas retiradas

En diciembre de 2026 se borraron de `screanshots munily/` 30 capturas y mockups de versiones anteriores
de la app, porque ya tienen una imagen nueva en `capturas/` o `mockups/`. Siguen en el historial de git:
[ver la carpeta como estaba](https://github.com/snieto-iaout/logosmunily/tree/1d39dda/screanshots%20munily)
(commit `1d39dda`).

Las otras {{N_ANTERIORES}} se quedan porque nada las reemplaza: son pantallas que la app o el PH de prueba
de hoy no dejan capturar (registro facial, app de administradores), que no salieron en diciembre o que son
de otro producto. El motivo de cada una está en su descripción.

## Cómo se hicieron

**Mockups.** Los marcos se dibujan en CSS (biseles negros redondeados) alrededor de una captura real; el
círculo es azul `#3888E8` y las tarjetas flotantes son recortes de la misma captura.

**Imágenes de IA.** Generadas con el gateway nan (`https://api.nan.builders/v1`), modelo
**flux-2-klein** por `/images/edits`, con tres íconos del repo como referencia de estilo (`ticket.png`,
`secure-shield 1.png` y `Gimnasio.png`). Se probó también qwen-image-2.1, pero no acepta imágenes de
referencia. El fondo se quita con rembg y una máscara de color, se recortan con margen y se exportan a
PNG y WebP. El prompt exacto de cada una está en `catalogo.json`.

## Cómo regenerar

Requisitos: Node 20+, ffmpeg en el PATH, Playwright (`playwright-core` + Chromium headless; las
rutas se cambian con `PLAYWRIGHT_CORE` y `CHROMIUM_SIN_INTERFAZ`), `uv` para el posproceso de IA,
y para la app, el CLI de Limrun (`lim`) con `adb`.

1. **Llaves.** El `.gitignore` ya excluye `.env` y `tmp/`. Copia las variables desde el `.env` del
   proyecto de videos (solo imprime los nombres):
   `node scripts/copiar-env.mjs "<ruta al .env de origen>"`
2. **Versiones disponibles:** `node --env-file=.env scripts/versiones.mjs`
3. **App (residente y guarda), en Limrun Android:** crea la instancia con la APK más reciente,
   abre el túnel adb y usa las funciones de `scripts/adb-funciones.sh` (modo demo de la barra de
   estado, captura, toque por texto). La lista de capturas, sus carpetas y las zonas a difuminar
   están en `scripts/capturas.json`. Borra la instancia y el asset al terminar.
4. **Dashboard:** `node --env-file=.env scripts/capturar-dashboard.mjs tmp/dashboard/es es` y lo
   mismo con `en` (uno detrás del otro: el idioma se guarda en la cuenta). Módulos en
   `scripts/dashboard-modulos.json`.
5. **Ordenar capturas** (copia, difumina y optimiza): `node scripts/organizar-capturas.mjs`
6. **Mockups:** `node scripts/mockups.mjs AAAA-MM` (lista en `scripts/mockups.json`).
7. **IA:** `node --env-file=.env scripts/generar-ia.mjs [iconos|ilustraciones|fondos]` (lista y
   prompts en `scripts/ia-lista.json`, tope de llamadas en `NAN_TOPE`) y luego
   `uv run --python 3.12 --with "rembg[cpu]" --with pillow python scripts/posproceso-ia.py AAAA-MM`
8. **Catálogo y este README:** `node scripts/catalogo.mjs` (la plantilla es
   `scripts/README.plantilla.md`; el README no se edita a mano). Las descripciones están en el campo
   `descripcion` de `catalogo.json` y se conservan en cada corrida. Si agregas imágenes, el script las
   incluye y avisa cuáles no tienen descripción: escríbela ahí mirando la imagen, no por el nombre, y
   corre el script otra vez. Los íconos llevan además `tema`; las capturas, `pantalla`.

Para una versión nueva, usa carpetas nuevas (`capturas/AAAA-MM_v<versión>/…`, `mockups/AAAA-MM/`,
`generados-ia/AAAA-MM/`): nunca sobrescribas las anteriores.

**Datos de ejemplo.** Para que las pantallas no salgan vacías, antes de capturar se crean datos
ficticios en UAT y al terminar se deshacen: dashboard con
`node --env-file=.env scripts/datos-demo-dashboard.mjs crear | deshacer`, app según
`scripts/datos-demo-app.md` (flujos en `scripts/flujos-datos-demo/`, contactos con
`scripts/contactos-demo.sh`). Los chats, las llamadas y las visitas del historial no se pueden borrar.

## Pendiente

- **Estado de cuenta «Mi comunidad»:** sigue sin información financiera; el dashboard no deja
  cargarla.
- **App de administradores:** la APK 2.55.1 no tiene modo administrador. La cuenta demo con rol
  Administrador en el dashboard ve en la app la vista de residente; no hay pantallas de PQRS ni de
  panel contable de administrador que capturar.
- **Registro facial:** el PH demo no lo tiene activo («Información personal» solo trae foto, nombre
  y teléfono).
- **Primer ingreso:** sale una sola vez por cuenta y la cuenta nueva arranca en inglés; por eso los
  términos, el avatar y el tutorial solo están en inglés. «Gracias por registrarte» del pre-registro
  solo está en español.
- **Errores de la app vistos al capturar:** la pantalla de pre-registro pendiente dice «nombre del
  ph» en lugar del nombre del PH, y el tutorial del primer ingreso sale en español con los botones
  en inglés.
- **Botón de pánico:** no se toca porque dispara una alerta real.
- En inglés, los contenidos que escribe el PH (comunicados, Bitácora del guarda) siguen en español.
