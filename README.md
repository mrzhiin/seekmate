# SeekMate

[English](./README.md) | [简体中文](./README.zh-Hans.md)

SeekMate is an **unofficial NodeSeek client for Android**, built with Expo and React Native. Browse and participate in the community with a mobile-friendly experience.

## Screenshots

![SeekMate home feed, categories, signed-out profile, and settings in light and dark modes](./docs/images/overview.webp)

_Screenshots from version 0.0.18; the current interface may differ._

## Features

- **Browse** the latest topics and replies, or explore posts by category.
- **Read** posts and comments with pagination, pull-to-refresh, and load more.
- **Publish** posts with a rich-text editor and optional NodeImage uploads.
- **Search** posts and revisit recent searches.
- **View your profile**, account statistics, and recently viewed posts.
- **Check in** manually or automatically when the app launches.
- **Check notifications** for unread alerts and open the notification page on the NodeSeek website.

## Platform Support

Available on **Android**.

## Download

- [Google Play](https://play.google.com/store/apps/details?id=com.angiin.seekmate)
- [GitHub Releases](https://github.com/mrzhiin/seekmate/releases) (APK)

## Notes

Image uploads require a NodeImage API key, which can be configured in settings. The key is stored locally and sent to NodeImage when uploading; it is not synchronized remotely. It is cleared whenever you log in successfully (including re-login) or log out.

## Android release builds: R8 workaround

In [v0.0.22-pre.3](https://github.com/mrzhiin/seekmate/releases/tag/v0.0.22-pre.3) (AGP 9.4.1, R8 9.4.24, `react-native-screens` 4.31.0), the optimized APK lacked the `layoutCallback` null check in `ScreenContainer.requestLayout()`. Android can call this method before the callback is initialized, causing a cold-start crash. The previous APK (R8 9.2.14) retained the check.

To keep R8 enabled for the rest of the app, [app.config.ts](./app.config.ts) sets this rule in `extraProguardRules`:

```proguard
-keep class com.swmansion.rnscreens.ScreenContainer { *; }
```

**When to remove:** After upgrading AGP/R8 or `react-native-screens`, test without the rule. Set `APP_ANDROID_RELEASE_OPTIMIZATION_ENABLED=true`, run `pnpm prebuild:android` and `pnpm build:android:apk`, then install the release APK. Verify repeated cold starts and navigation on the affected Android 15 device before dropping the rule. A debug build cannot verify this fix.

## License

This project is licensed under the [MIT License](./LICENSE).

## Acknowledgements

- [NodeSeek](https://www.nodeseek.com/)
- [Expo](https://expo.dev/)
- [React Native](https://reactnative.dev/)
