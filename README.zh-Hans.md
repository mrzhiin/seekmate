# SeekMate

[English](./README.md) | [简体中文](./README.zh-Hans.md)

SeekMate 是一款基于 Expo 和 React Native 构建的 **Android 端 NodeSeek 非官方客户端**，让你在移动设备上更方便地浏览和参与社区。

## 界面预览

![SeekMate 浅色和深色模式下的首页、版块、未登录个人页面和设置界面](./docs/images/overview.webp)

_截图来自 0.0.18 版本，当前界面可能有所不同。_

## 功能特性

- **浏览帖子**：查看最新主题和回复，或按版块浏览。
- **阅读内容**：查看正文和评论，支持分页、下拉刷新和加载更多。
- **发布帖子**：使用富文本编辑器，可通过 NodeImage 上传图片。
- **搜索内容**：搜索帖子并查看最近搜索记录。
- **个人中心**：查看账户统计和最近浏览的帖子。
- **每日签到**：手动签到，或在应用启动时自动签到。
- **查看通知**：查看未读提醒并跳转至 NodeSeek 网页。

## 平台支持

目前支持 **Android**。

## 下载

- [Google Play](https://play.google.com/store/apps/details?id=com.angiin.seekmate)
- [GitHub Releases](https://github.com/mrzhiin/seekmate/releases)（APK）

## 说明

上传图片前需在设置中配置 NodeImage API Key。Key 保存在本机，上传时会发送给 NodeImage，但不会远程同步；每次成功登录（包括重新登录）或退出登录时都会清空。

## Android 正式版：R8 兼容性处理

[v0.0.22-pre.3](https://github.com/mrzhiin/seekmate/releases/tag/v0.0.22-pre.3)（AGP 9.4.1、R8 9.4.24、`react-native-screens` 4.31.0）的优化版 APK 中，`ScreenContainer.requestLayout()` 缺少了对 `layoutCallback` 的空值检查。Android 可能在回调初始化前调用该方法，导致冷启动闪退。上一版 APK（R8 9.2.14）保留了这项检查。

为保留应用其他部分的 R8 优化，[app.config.ts](./app.config.ts) 在 `extraProguardRules` 中只对该类添加保留规则：

```proguard
-keep class com.swmansion.rnscreens.ScreenContainer { *; }
```

**移除条件：** 升级 AGP/R8 或 `react-native-screens` 后，临时移除该规则，设置 `APP_ANDROID_RELEASE_OPTIMIZATION_ENABLED=true`，依次运行 `pnpm prebuild:android` 和 `pnpm build:android:apk`。安装正式版 APK，在曾出现闪退的 Android 15 真机上多次冷启动并测试页面跳转，确认正常后再正式移除规则。Debug 包不能验证此修复。

## 许可证

本项目使用 [MIT License](./LICENSE)。

## 致谢

- [NodeSeek](https://www.nodeseek.com/)
- [Expo](https://expo.dev/)
- [React Native](https://reactnative.dev/)
