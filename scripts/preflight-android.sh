#!/usr/bin/env bash
# Giro completo prima di una build (locale o EAS). Se un passo fallisce, niente build.
# Uso (Git Bash, dalla radice del repo): bash scripts/preflight-android.sh [--skip-build]
#   --skip-build  riusa l'APK di release già compilato (solo prova sull'emulatore)
set -uo pipefail

APP_ID=it.famiglia.buscg4
AVD=apktest
SERIAL=emulator-5556
PORT=5556
DEV="$LOCALAPPDATA/android-dev"
export JAVA_HOME="$DEV/jdk-17.0.20.1+1"
export ANDROID_HOME="$DEV/Sdk"
export ANDROID_AVD_HOME="$DEV/avd"
ADB="$ANDROID_HOME/platform-tools/adb.exe"
OUT="${TEMP:-/tmp}/preflight-bus-cg4"
APK=android/app/build/outputs/apk/release/app-release.apk
mkdir -p "$OUT"

fail() { echo "PREFLIGHT FALLITO: $*"; exit 1; }
step() { echo; echo "== $* =="; }
adbs() { timeout "${T:-20}" "$ADB" -s "$SERIAL" "$@"; }

step "1. Ambiente: Node del PC = Node di eas.json"
local_node=$(node -v | tr -d v)
eas_node=$(node -p "require('./eas.json').build.apk.node || ''")
[ "$local_node" = "$eas_node" ] || fail "Node locale $local_node, eas.json $eas_node"
echo "Node $local_node ok"

step "2. Lock installabile con npm ci (come su EAS)"
npm ci --dry-run >"$OUT/npmci.log" 2>&1 || { tail -20 "$OUT/npmci.log"; fail "npm ci"; }

step "3. Dipendenze ed Expo"
npx -y expo-doctor >"$OUT/doctor.log" 2>&1 || { cat "$OUT/doctor.log"; fail "expo-doctor"; }
npx expo install --check >"$OUT/check.log" 2>&1 || { cat "$OUT/check.log"; fail "expo install --check"; }

step "4. Codice: tsc, lint, test"
npx tsc --noEmit || fail "tsc"
npx expo lint || fail "lint"
npx jest --silent >"$OUT/jest.log" 2>&1 || { tail -40 "$OUT/jest.log"; fail "jest"; }
grep -E "^Tests:" "$OUT/jest.log"

if [ "${1:-}" != "--skip-build" ]; then
  step "5. Prebuild pulito e build di RELEASE locale (come EAS, solo x86_64)"
  CI=1 npx expo prebuild --platform android --clean --no-install >"$OUT/prebuild.log" 2>&1 \
    || { tail -30 "$OUT/prebuild.log"; fail "prebuild"; }
  # Senza SENTRY_AUTH_TOKEN il caricamento delle source map fallirebbe: in locale si salta
  # --max-workers=2: con tutti i core il PC è andato in crash durante la build (24/10)
  (cd android && SENTRY_DISABLE_AUTO_UPLOAD=true ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=2 --console=plain) \
    >"$OUT/gradle.log" 2>&1 || { grep -E "FAILURE|error|What went wrong" -A5 "$OUT/gradle.log" | head -40; fail "gradle assembleRelease"; }
fi
[ -f "$APK" ] || fail "APK non trovato: $APK"
ls -la "$APK"

step "6. Emulatore di prova senza finestra ($AVD)"
if ! "$ADB" devices | grep -q "^$SERIAL"; then
  "$ANDROID_HOME/emulator/emulator.exe" -avd "$AVD" -port $PORT -no-window -no-boot-anim \
    -no-snapshot -no-audio -gpu swiftshader_indirect >"$OUT/emulator.log" 2>&1 &
fi
for _ in $(seq 1 120); do
  [ "$(T=5 adbs shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break
  sleep 3
done
[ "$(T=5 adbs shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] || fail "emulatore non partito"
# boot_completed arriva prima del package manager: senza attesa la prima install può fallire
for _ in $(seq 1 40); do
  T=5 adbs shell pm path android 2>/dev/null | grep -q package: && break
  sleep 3
done

step "7. Installazione pulita"
T=30 adbs uninstall "$APP_ID" >/dev/null 2>&1
T=180 adbs install "$APK" | tail -1 | grep -q Success || fail "installazione"
T=10 adbs shell pm grant "$APP_ID" android.permission.POST_NOTIFICATIONS 2>/dev/null

check_alive() { # $1 = descrizione
  sleep 20
  T=15 adbs logcat -d -b crash,main >"$OUT/logcat-$2.txt" 2>/dev/null
  # Solo i crash dell'app: l'emulatore ha spesso crash di processi di sistema (es. Bluetooth)
  T=15 adbs logcat -d -b crash >"$OUT/crash-$2.txt" 2>/dev/null
  if grep -q "buscg4" "$OUT/crash-$2.txt" || grep -qE "ReactNativeJS.*(Error|Exception)" "$OUT/logcat-$2.txt"; then
    cat "$OUT/crash-$2.txt" | head -60
    grep -E -A10 "ReactNativeJS.*(Error|Exception)" "$OUT/logcat-$2.txt" | head -40
    fail "$1: crash nel log (completo in $OUT/logcat-$2.txt)"
  fi
  T=5 adbs shell pidof "$APP_ID" >/dev/null || fail "$1: processo morto"
  T=15 adbs exec-out screencap -p >"$OUT/screen-$2.png"
  echo "$1 ok (screenshot $OUT/screen-$2.png)"
}

step "8. Primo avvio"
T=5 adbs logcat -c
T=10 adbs shell monkey -p "$APP_ID" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
check_alive "Primo avvio" first

step "9. Riavvio a freddo"
T=10 adbs shell am force-stop "$APP_ID"
T=5 adbs logcat -c
T=10 adbs shell monkey -p "$APP_ID" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
check_alive "Riavvio a freddo" cold

echo
echo "PREFLIGHT OK: si può firmare e distribuire."
