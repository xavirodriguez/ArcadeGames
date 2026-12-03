# Expo SDK 57 — Pinned Version Reference

> **Version:** `expo@~57.0.30` (pinned in `package.json`)
> **Release:** 2024-2025
> **React Native:** 0.86.x
> **React:** 19.x

---

## Key Packages Used
| Package | Version | Purpose |
|---------|---------|---------|
| `expo` | ~57.0.30 | Core SDK |
| `expo-router` | ~57.0.28 | File-based routing |
| `expo-asset` | ~57.0.20 | Asset loading |
| `expo-audio` | ~57.0.5 | Audio playback (replaces expo-av) |
| `expo-font` | ~57.0.4 | Font loading |
| `expo-haptics` | ~57.0.3 | Haptic feedback |
| `expo-constants` | ~57.0.22 | Build-time constants |
| `expo-crypto` | ~57.0.4 | Crypto primitives |
| `expo-secure-store` | ~57.0.4 | Encrypted storage |
| `expo-splash-screen` | ~57.0.10 | Launch screen |
| `expo-updates` | ~57.0.26 | OTA updates |
| `expo-dev-client` | ~57.0.20 | Development client |
| `expo-doctor` | ^1.20.1 | Diagnostics |

## Config Files
- `app.config.ts` — Dynamic config (plugins, schemes, etc.)
- `app.json` — Static manifest
- `eas.json` — EAS Build profiles (dev, preview, prod)

## Notable APIs
### `expo-router`
```typescript
// File-based routing in app/
import { Link, router, useLocalSearchParams } from 'expo-router';
// <Link href="/game/asteroids" />
// router.push('/game/asteroids')
```

### `expo-audio` (New in SDK 57)
```typescript
import { Audio } from 'expo-audio';
const sound = await Audio.Sound.createAsync({ uri: 'sound.wav' });
await sound.playAsync();
```
> Replaces `expo-av` — lower latency, simpler API

### `expo-updates` (OTA)
```typescript
import * as Updates from 'expo-updates';
await Updates.reloadAsync(); // Pull latest JS bundle
```

## Build Profiles (`eas.json`)
```json
{
  "build": {
    "development": { "developmentClient": true, "distribution": "internal" },
    "preview": { "distribution": "internal", "channel": "preview" },
    "production": { "distribution": "store", "channel": "production" }
  }
}
```

## Commands
```bash
pnpm start          # Expo dev server
pnpm android        # Run on Android
pnpm ios            # Run on iOS
pnpm web            # Run on web
pnpm build:dev      # EAS dev build
pnpm build:preview  # EAS preview build
pnpm build:prod     # EAS production build
pnpm deploy:preview # OTA to preview channel
pnpm deploy:prod    # OTA to production channel
```

## Upgrade Process
1. Update `package.json` versions
2. Run `pnpm install`
3. Run `npx expo install --fix`
4. Test all platforms
5. Create ADR for breaking changes
6. Run `/setup-engine` to update references
