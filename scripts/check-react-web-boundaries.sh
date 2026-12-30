#!/bin/bash

# check-react-web-boundaries.sh
# Ensures @arcadekernel/react remains pure Web/DOM without React Native, Expo, Skia, or game-specific imports.

REACT_WEB_PATH="packages/react/src"
EXIT_CODE=0

echo "🔍 Checking @arcadekernel/react boundaries..."

FORBIDDEN_NATIVE=("react-native" "react-native-gesture-handler" "react-native-reanimated" "expo-" "@shopify/react-native-skia" "@colyseus" "@arcadekernel/renderer-skia" "@arcadekernel/react-native")

for pkg in "${FORBIDDEN_NATIVE[@]}"; do
    if grep -r "$pkg" "$REACT_WEB_PATH" --exclude-dir=__tests__ > /dev/null; then
        echo "❌ ERROR: Forbidden native/platform import found: '$pkg' in $REACT_WEB_PATH"
        grep -r "$pkg" "$REACT_WEB_PATH" --exclude-dir=__tests__
        EXIT_CODE=1
    fi
done

FORBIDDEN_DOMAIN=("src/games" "src/app" "@/src")

for domain in "${FORBIDDEN_DOMAIN[@]}"; do
    if grep -r "$domain" "$REACT_WEB_PATH" > /dev/null; then
        echo "❌ ERROR: @arcadekernel/react must not depend on game/app code: '$domain'"
        grep -r "$domain" "$REACT_WEB_PATH"
        EXIT_CODE=1
    fi
done

if [ $EXIT_CODE -eq 0 ]; then
    echo "✅ Boundaries check passed! @arcadekernel/react is clean."
else
    echo "❌ Boundaries check failed."
fi

exit $EXIT_CODE
