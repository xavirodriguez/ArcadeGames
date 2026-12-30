#!/bin/bash

# check-renderer-2d-boundaries.sh
# Ensures that @arcadekernel/renderer-2d stays platform- and backend-agnostic (ADR-025 / ADR-027).

RENDERER_2D_PATH="packages/renderer-2d/src"
EXIT_CODE=0

echo "🔍 Checking @arcadekernel/renderer-2d boundaries..."

FORBIDDEN_PLATFORM=("react-native" "react-native-gesture-handler" "react-native-reanimated" "expo-" "@shopify/react-native-skia" "@colyseus" "HTMLCanvasElement" "OffscreenCanvas" "CanvasRenderingContext2D")

for pkg in "${FORBIDDEN_PLATFORM[@]}"; do
    if grep -r "$pkg" "$RENDERER_2D_PATH" --exclude-dir=__tests__ > /dev/null; then
        echo "❌ ERROR: Forbidden backend/platform reference found: '$pkg' in $RENDERER_2D_PATH"
        grep -r "$pkg" "$RENDERER_2D_PATH" --exclude-dir=__tests__
        EXIT_CODE=1
    fi
done

FORBIDDEN_DOMAIN=("src/games" "src/app" "@arcadekernel/renderer-canvas" "@arcadekernel/renderer-skia" "@arcadekernel/gameplay-kit")

for domain in "${FORBIDDEN_DOMAIN[@]}"; do
    if grep -r "$domain" "$RENDERER_2D_PATH" > /dev/null; then
        echo "❌ ERROR: Forbidden layer dependency found: '$domain' in $RENDERER_2D_PATH"
        grep -r "$domain" "$RENDERER_2D_PATH"
        EXIT_CODE=1
    fi
done

if [ $EXIT_CODE -eq 0 ]; then
    echo "✅ Boundaries check passed! @arcadekernel/renderer-2d is clean."
else
    echo "❌ Boundaries check failed."
fi

exit $EXIT_CODE
