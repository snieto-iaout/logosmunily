#!/usr/bin/env bash
# Carga contactos FICTICIOS en el emulador (Limrun viene sin contactos). Los usan
# FastPass y Accesos frecuentes. Los números son de relleno (+57 300 000 00XX):
# UAT no envía invitaciones reales.
#
# Uso (con el túnel adb abierto):  source scripts/adb-funciones.sh && bash scripts/contactos-demo.sh
set -u
export PATH="$PATH:/c/Users/sergi/AppData/Local/Android/Sdk/platform-tools" MSYS_NO_PATHCONV=1
S="${S:-$(adb devices | tr -d '\r' | grep -m1 "127.0.0.1:.*device$" | cut -f1)}"
[ -n "$S" ] || { echo "SIN TÚNEL ADB"; exit 1; }

ultimo_raw() {
  adb -s "$S" shell content query --uri content://com.android.contacts/raw_contacts --projection _id 2>/dev/null \
    | tr -d '\r' | grep -o "_id=[0-9]*" | tail -1 | cut -d= -f2
}
sembrar() {
  # En una instancia recién creada la primera consulta puede volver vacía: se reintenta
  # hasta ver el raw_contact NUEVO.
  local antes rid=""
  antes=$(ultimo_raw)
  adb -s "$S" shell content insert --uri content://com.android.contacts/raw_contacts --bind account_type:n: --bind account_name:n:
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    rid=$(ultimo_raw)
    [ -n "$rid" ] && [ "$rid" != "$antes" ] && break
    rid=""; sleep 1
  done
  [ -n "$rid" ] || { echo "SIN raw_contact para $1"; return 1; }
  adb -s "$S" shell content insert --uri content://com.android.contacts/data --bind raw_contact_id:i:"$rid" \
    --bind mimetype:s:vnd.android.cursor.item/name --bind data1:s:"\"$1\""
  adb -s "$S" shell content insert --uri content://com.android.contacts/data --bind raw_contact_id:i:"$rid" \
    --bind mimetype:s:vnd.android.cursor.item/phone_v2 --bind data1:s:"\"$2\"" --bind data2:i:2
  echo "contacto $1"
}
sembrar "Laura Gómez"     "+57 300 000 0001"
sembrar "Andrés Rojas"    "+57 300 000 0002"
sembrar "Camila Torres"   "+57 300 000 0003"
sembrar "Julián Herrera"  "+57 300 000 0004"
sembrar "Valentina Ríos"  "+57 300 000 0005"
sembrar "Santiago Mejía"  "+57 300 000 0006"
adb -s "$S" shell content query --uri content://com.android.contacts/data --projection display_name:data1 \
  --where "mimetype_id=5" 2>/dev/null | tr -d '\r'
