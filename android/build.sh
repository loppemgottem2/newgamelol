#!/bin/bash
# Builds Grandmas-Antique.apk in the main folder.
# Needs a JDK and the Android SDK in ANDROID_HOME, with platforms/android-35 and build-tools/35.0.0.
# Usage: android/build.sh <signing key file> <key password file> <folder with the four .woff2 font files>
set -euo pipefail
KEY=$(realpath "$1"); PW=$(realpath "$2"); FONTS=$(realpath "$3"); cd "$(dirname "$0")"
SDK=$ANDROID_HOME/platforms/android-35/android.jar; PATH=$ANDROID_HOME/build-tools/35.0.0:$PATH; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; umask 022
mkdir -p "$T"/{assets/www,cls}; cp -r ../css ../js ../lib ../assets "$T/assets/www/"
python3 - "$FONTS" "$T/assets/www/index.html" <<'P'
import sys,re,base64
s=open('../index.html').read(); css=''
for f,n,w in [('barlow-condensed-latin-400-normal','Barlow Condensed',400),('barlow-condensed-latin-600-normal','Barlow Condensed',600),('barlow-condensed-latin-700-normal','Barlow Condensed',700),('reenie-beanie-latin-400-normal','Reenie Beanie',400)]:
    css+='@font-face{font-family:"%s";font-weight:%d;src:url(data:font/woff2;base64,%s)}'%(n,w,base64.b64encode(open(sys.argv[1]+'/'+f+'.woff2','rb').read()).decode())
s,n=re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>',lambda m:'<style>'+css+'</style>',s); assert n==1
open(sys.argv[2],'w').write(s)
P
aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -o "$T/a.apk" -I "$SDK" --manifest AndroidManifest.xml -A "$T/assets" --min-sdk-version 21 --target-sdk-version 35 --version-code 4 --version-name 1.3 "$T/res.zip"
javac -nowarn -source 8 -target 8 -bootclasspath "$SDK" -d "$T/cls" $(find src -name '*.java') 2>&1 | grep -v "^Picked\|^warning\|^Note\|warnings\?$" || true
(cd "$T" && d8 --release --min-api 21 --lib "$SDK" --output . $(cd "$T" && find cls -name '*.class') && zip -q -j a.apk classes.dex)
zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
apksigner sign --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --ks "$KEY" --ks-pass "file:$PW" --out ../Grandmas-Antique.apk "$T/b.apk"; rm -f ../Grandmas-Antique.apk.idsig
ls -la ../Grandmas-Antique.apk
