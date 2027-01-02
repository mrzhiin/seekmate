# AGENTS.md

## Repository structure

- This pnpm workspace contains the Expo + React Native app at the root and the private `@seekmate/native` package in `packages/native/`. The app has iOS configuration and scripts, but the NodeSeek client currently runs on Android only. There is no iOS or web fallback.
- Startup: `index.ts` → `app/index.tsx` → `stack/rootStack.tsx`. Keep `SessionProvider` outside `QueryProvider` and `state/autoCheckIn.tsx` under both. Starting the app can trigger a real check-in.
- Put screens in `app/`, reusable UI in `components/`, React Query hooks in `hooks/services/`, providers in `state/`, shared infrastructure in `lib/`, and persisted Zustand stores in `store/`. Use the app's `@/*` alias from `tsconfig.base.json`.
- Update `stack/screen.ts`, `stack/screenName.ts`, and `stack/screenParams.ts` together when changing routes. `app/singin/` is intentional. `ScreenName.Singin` and `ScreenName.Signin` both exist; do not rename either in isolation.

## Development commands

Run from the repository root unless noted. Use `pnpm install` for the workspace and `pnpm start` for Metro.

| Task | Command |
| --- | --- |
| App and native TypeScript tests | `pnpm test` |
| App type checks | `pnpm check:android` and `pnpm check:ios` |
| Native package type check | `pnpm --filter @seekmate/native run check` |
| Rust tests | `cd packages/native/rust && cargo test --workspace --locked` |
| Generate Android project | `pnpm prebuild:android` |
| Build debug APK | `pnpm build:android:debug` |
| Build release APK or AAB | `pnpm build:android:apk` or `pnpm build:android:aab` |

Run prebuild before the first Android build and after changing Expo config or plugins. Rebuild and reinstall the app after native code or binding changes; reloading Metro is not enough. See [the native package guide](packages/native/README.md) for setup and API usage.

## Native module

- Keep NodeSeek reads and writes in `@seekmate/native`. Use typed business methods, not a generic HTTP bridge or injected WebView scripts. The client uses `https://www.nodeseek.com` independently of the app's environment variables.
- In `packages/native/`, `src/index.ts` exposes the TypeScript API and handles cancellation and error mapping. `cpp/` coordinates Nitro promises, request lifetimes, and session generations. `rust/crates/seekmate-core/` owns request construction, parsing, and validation; `seekmate-bridge/` exposes the Rust API to C++. `android/` contains the maintained Kotlin, OkHttp, CookieManager, JNI, and build integration.
- After editing `packages/native/src/SeekMate.nitro.ts`, run `pnpm --filter @seekmate/native run generate`. Include the regenerated `packages/native/nitrogen/generated/` bindings with the change. Never edit them by hand.
- Use the Rust toolchain and targets pinned in `packages/native/rust/rust-toolchain.toml`. Gradle needs `cargo-ndk` on `PATH`. CMake builds Rust for the selected Android ABIs.

## Session and networking

- Native is the only source of login state. Use `hooks/useSession.ts` in components and `lib/auth/session.ts` elsewhere. Do not persist login identity in Zustand or infer it from cache ownership or WebView messages.
- Keep interactive sign-in and site verification in WebView. Confirm sign-in with the current `verifySession()` result, not a previous `getSession()` snapshot. `unknown` does not mean signed out. Use `signOutUserSession()` in the app to coordinate native cleanup and private caches.
- Scope account-specific query keys by user ID. Forward React Query's `signal` to reads. Capture `getSessionSignal()` before starting account work and check it before updating caches, rolling back, navigating, or showing notifications. Signing back into the same account can invalidate tasks without changing the UID or snapshot reference.
- Keep cookies, credentials, and raw NodeSeek responses out of JavaScript and logs. Return typed data and sanitized errors. Do not automatically retry, redirect, or replay writes, including after a challenge or timeout.

## Testing and device verification

- Run the checks relevant to the changed layer. Cover request rules and parsing with sanitized Rust fixtures, and cancellation, session changes, and error mapping in `packages/native/tests/` or `tests/`.
- Verify CookieManager sharing, WebView sign-in, and native networking on an Android device. Type checks and mocks cannot establish that these work together.
- Obtain explicit permission before real account writes. Check the automatic check-in setting before launching a signed-in test app. Verify changes with independent reads, never by sending a second write for comparison. If the outcome is unknown, check server state before retrying.

## Configuration and generated files

- Expo and build scripts use `dotenvx run -f .env.local -f .env --ignore=MISSING_ENV_FILE -- ...`. Keep `EXPO_NO_DOTENV=1` and `EXPO_NO_CLIENT_ENV_VARS=1`. For new or renamed public app settings, update `.env.example`, `app.config.ts`, `types/expoExtra.ts`, and `lib/config/index.ts`. Never expose signing or Sentry credentials through Expo extras.
- Root `android/` and `ios/` are gitignored Expo output. Prebuild can replace them. Make lasting app-level changes in `app.config.ts` or `plugins/`, not in generated projects. This does not apply to `packages/native/android/`.
- Styling uses Tailwind v4 and Uniwind. Import `global.css` once in `app/index.tsx`. `metro.config.ts` generates `types/uniwind-types.d.ts`; Biome excludes it. Do not edit it manually.

## CI and release

- `.github/workflows/android-release.yml` uses Node 24 and pnpm 10. APK and AAB builds run in separate jobs. Set `APP_ANDROID_BUILD_TARGET` to `apk` or `aab` before prebuild; the AAB target disables APK splits. Check both jobs when changing native build requirements.
- `plugins/withSignedPlugin.ts` requires `APP_RELEASE_STORE_FILE`, `APP_RELEASE_STORE_PASSWORD`, `APP_RELEASE_KEY_ALIAS`, and `APP_RELEASE_KEY_PASSWORD`. The Sentry Expo plugin requires `SENTRY_AUTH_TOKEN`, `SENTRY_PROJECT`, and `SENTRY_ORGANIZATION`.
- After the release APK build, CI runs `pnpm exec tsx scripts/rename-apk.ts`, which reads `android/app/build/outputs/apk/release/output-metadata.json`. CI uploads both APK and AAB artifacts but attaches only APKs to the GitHub Release.
