#!/usr/bin/env bash
# Funciones para capturar la app en una instancia de Limrun Android con el túnel adb
# ya abierto (lim android connect … en segundo plano). Se cargan con:
#   source scripts/adb-funciones.sh
# Tocan SIEMPRE por texto o descripción (tocar.mjs del proyecto de videos, que bloquea
# lo que envía, crea, registra, paga, etc.). Nunca por coordenadas.
export PATH="$PATH:/c/Users/sergi/AppData/Local/Android/Sdk/platform-tools" MSYS_NO_PATHCONV=1
export ADB_PATH="C:/Users/sergi/AppData/Local/Android/Sdk/platform-tools/adb.exe"
VIDEOS="${VIDEOS:-C:/Users/sergi/OneDrive/Documentos/munily/proyecto videos centro de ayuda}"
S=$(adb devices | tr -d '\r' | grep -m1 "127.0.0.1:.*device$" | cut -f1)
[ -n "$S" ] || echo "SIN TÚNEL ADB"
PAQ="${PAQ:-com.munily.movil}"

T() { (cd "$VIDEOS" && node pruebas/grabacion/tocar.mjs "$S" "$@"); }
listar() { T --listar; }
tocar() { T --texto "$1" || T --desc "$1"; }
tocarp() { T --prefijo "$1"; }
dormir() { sleep "${1:-2}"; }
atras() { adb -s "$S" shell input keyevent 4; }
# Barra de estado limpia: modo demo de SystemUI (9:41, batería, wifi y señal llenas).
demo() {
  adb -s "$S" shell settings put global sysui_demo_allowed 1
  local b="am broadcast -a com.android.systemui.demo -e command"
  adb -s "$S" shell "$b enter; $b clock -e hhmm 0941; $b battery -e level 100 -e plugged false; \
    $b network -e wifi show -e level 4 -e fully true; $b network -e mobile show -e datatype none -e level 4 -e fully true; \
    $b notifications -e visible false; $b status -e volume hide -e bluetooth hide -e location hide -e alarm hide" > /dev/null
}
# Captura PNG nativa, sin recortar.
captura() { mkdir -p "$(dirname "$1")"; adb -s "$S" exec-out screencap -p > "$1"; echo "captura $1"; }
reiniciar() {
  adb -s "$S" shell am force-stop "$PAQ"
  local act; act=$(adb -s "$S" shell cmd package resolve-activity --brief "$PAQ" | tr -d '\r' | tail -1)
  adb -s "$S" shell am start -W -n "$act" > /dev/null; sleep 7
}
idioma() { adb -s "$S" shell cmd locale set-app-locales "$PAQ" --locales "$1"; reiniciar; }
deslizar_arriba() { adb -s "$S" shell input swipe 540 1700 540 900 400; sleep 1; }
deslizar_abajo() { adb -s "$S" shell input swipe 540 900 540 1700 400; sleep 1; }
