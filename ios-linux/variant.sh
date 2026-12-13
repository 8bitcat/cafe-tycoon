# Varianten för bygget i WSL (kopierat från mobilfabriken/ios-linux, 2026-12-13). Cafe Tycoon har bara en variant.
#   . ios-linux/variant.sh [cafetycoon]     sätter VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
# APPNAMN = SwiftPM-produkten (körbara filen, modulen, ~/xt/<APPNAMN>, ~/xt/ut/<APPNAMN>.ipa).
# APPID = appens Apple ID i App Store Connect.
VARIANT=${1:-cafetycoon}
case "$VARIANT" in
  cafetycoon) APPNAMN=CafeTycoon; BUNDLE=io.eightbitcat.cafetycoon; APPID=6846571385; NAMN="Cafe Tycoon"; SCHEMA=cafetycoon ;;
  *) echo "okänd variant «$VARIANT» (cafetycoon)" >&2; return 1 2>/dev/null || exit 1 ;;
esac
export VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
