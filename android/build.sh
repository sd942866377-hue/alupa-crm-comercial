#!/bin/bash
# Compila la app @luP@ CRM (APK) que abre crm-campo-henry.vercel.app a pantalla completa.
# Requiere (Ubuntu/Debian): sudo apt install openjdk-17-jdk aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# La firma NO está en el repositorio. Pasa la carpeta de la firma en FIRMA (por defecto ../../firma-apk).
set -e
cd "$(dirname "$0")"
ANDROID_JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
FIRMA="${FIRMA:-../../firma-apk}"
KS="$FIRMA/alupa-crm.keystore"
if [ ! -f "$KS" ]; then echo "Falta la firma en $KS"; exit 1; fi
CLAVE="$(cat "$FIRMA/clave.txt")"
rm -rf build && mkdir -p build/classes build/gen build/dex
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -F build/base.apk
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -nowarn -Xlint:-options \
  -d build/classes $(find src build/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=21 --output=build/dex/classes.dex build/classes
cp build/base.apk build/unaligned.apk
(cd build/dex && aapt add ../unaligned.apk classes.dex)
zipalign -f -p 4 build/unaligned.apk build/aligned.apk
mkdir -p ../public/app
apksigner sign --ks "$KS" --ks-key-alias alupacrm --ks-pass "pass:$CLAVE" --key-pass "pass:$CLAVE" \
  --min-sdk-version 21 --v4-signing-enabled false --out ../public/app/AlupaCRM.apk build/aligned.apk
apksigner verify --verbose ../public/app/AlupaCRM.apk
echo "Listo: public/app/AlupaCRM.apk"
