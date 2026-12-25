#!/usr/bin/env bash
# Opens the test app on a pretend Android phone and fails unless the title screen appears.
set -euo pipefail
apk=$1; sdk=${ANDROID_HOME:?}; tools=$sdk/cmdline-tools/latest/bin; image='system-images;android-36;google_apis;x86_64'
export ANDROID_AVD_HOME=$HOME/.android/avd  # avdmanager and the emulator look in different places otherwise
mkdir -p "$ANDROID_AVD_HOME"; sudo chmod 666 /dev/kvm
trap 'code=$?; [ $code = 0 ] || tail -25 emulator.log; exit $code' EXIT
yes 2>/dev/null | "$tools/sdkmanager" --install "$image" emulator platform-tools > /dev/null || true
echo no | "$tools/avdmanager" create avd -n orbit -k "$image" -d pixel_7 > /dev/null
"$sdk/emulator/emulator" -avd orbit -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 > emulator.log 2>&1 &
sleep 10; kill -0 $! || exit 1
adb=$sdk/platform-tools/adb
timeout 480 "$adb" wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'
"$adb" install -r "$apk" > /dev/null
"$adb" shell am start -W -n io.github.woeman.orbit/.MainActivity
words=''
for _ in $(seq 12); do
  sleep 15; "$adb" exec-out screencap -p > orbit-android.png
  words=$(tesseract orbit-android.png - --psm 11 2>/dev/null | tr -s '\n ' ' ' || true)
  if grep -qi settings <<< "$words" && grep -qi play <<< "$words"; then echo "::notice title=Android screen::$words"; exit 0; fi
done
echo "::error title=Android screen::${words:-no words found}"
"$adb" logcat -d | grep -iE 'orbit|chromium|AndroidRuntime' | tail -40
exit 1
