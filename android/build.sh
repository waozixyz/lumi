#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../ziran/ziran"
app=../../waozi/lumi
ZIRAN_ANDROID_MANIFEST="$app/android/manifest.xml" \
ZIRAN_ANDROID_VERSION_CODE=${ZIRAN_ANDROID_VERSION_CODE:-2} \
ZIRAN_ANDROID_PACKAGE=xyz.waozi.lumi \
ZIRAN_ANDROID_APK="$app/build/lumi.apk" \
    android/build.sh "${1:-build}" "$app/lumi.tsx"
