import "tsx/cjs";
import type { ConfigContext, ExpoConfig } from "expo/config";
import {
	type ConfigPlugin,
	type StaticPlugin,
	withPlugins,
} from "expo/config-plugins";
import * as v from "valibot";
import { ExpoExtraSchema } from "./types/expoExtra";

const VersionCode = 21;
const PackageIdentifier = "com.angiin.seekmate";
const abis =
	typeof process.env.APP_RELEASE_ABIS === "string" &&
	process.env.APP_RELEASE_ABIS.length
		? process.env.APP_RELEASE_ABIS.split(",").map((x) => x.trim())
		: ["armeabi-v7a", "arm64-v8a", "x86_64"];

const releaseOptimizationEnabled =
	process.env.APP_ANDROID_RELEASE_OPTIMIZATION_ENABLED === "true";
const androidAbiSplitsEnabled = process.env.APP_ANDROID_BUILD_TARGET !== "aab";

const config = ({ config }: ConfigContext): ExpoConfig => {
	const extra = v.parse(ExpoExtraSchema, {
		apiBaseUrl: process.env.APP_PUBLIC_API_BASEURL,
		siteUrl: process.env.APP_PUBLIC_SITE_URL,
		githubUrl: process.env.APP_PUBLIC_GITHUB_URL,
		sentryDsn: process.env.APP_PUBLIC_SENTRY_DSN,
	});

	const plugins: (StaticPlugin | ConfigPlugin | string)[] = [
		[
			"expo-build-properties",
			{
				android: {
					cmakeVersion: "4.4.5",
					buildArchs: abis,
					enableMinifyInReleaseBuilds: releaseOptimizationEnabled,
					enableShrinkResourcesInReleaseBuilds: releaseOptimizationEnabled,
					extraProguardRules: `
						-keep class com.swmansion.rnscreens.ScreenContainer { *; }
					`,
				},
				ios: {
					extraPods: [
						{
							name: "SDWebImage",
							modular_headers: true,
						},
					],
				},
			},
		],
		[
			"./plugins/withAndroidBuildVersions.ts",
			{ gradleVersion: "9.6.1", agpVersion: "9.4.1" },
		],
		[
			"./plugins/withGradleJvmArgs.ts",
			{
				value: "-Xmx4g -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8",
			},
		],
		[
			"expo-splash-screen",
			{
				backgroundColor: "#ffffff",
				image: "./assets/app/splash-icon-light.png",
				dark: {
					image: "./assets/app/splash-icon-light.png",
					backgroundColor: "#333333",
				},
			},
		],
		[
			"expo-localization",
			{
				supportedLocales: {
					android: ["en", "zh-Hans"],
					ios: ["en", "zh-Hans"],
				},
			},
		],
		[
			"expo-font",
			{
				android: {
					fonts: [
						{
							fontFamily: "SeekMateEmoji",
							fontDefinitions: [
								{
									path: "./assets/fonts/SeekMateEmoji.android.ttf",
									weight: 400,
								},
							],
						},
					],
				},
				ios: { fonts: ["./assets/fonts/SeekMateEmoji.ios.ttf"] },
			},
		],
	];

	if (androidAbiSplitsEnabled) {
		plugins.push([
			"./plugins/withAndroidAbiSplits.ts",
			{ abis, universalApk: true },
		]);
	}

	if (
		process.env.APP_RELEASE_STORE_FILE &&
		process.env.APP_RELEASE_STORE_PASSWORD &&
		process.env.APP_RELEASE_KEY_ALIAS &&
		process.env.APP_RELEASE_KEY_PASSWORD
	) {
		plugins.push([
			"./plugins/withSignedPlugin.ts",
			{
				storeFile: process.env.APP_RELEASE_STORE_FILE,
				storePassword: process.env.APP_RELEASE_STORE_PASSWORD,
				keyAlias: process.env.APP_RELEASE_KEY_ALIAS,
				keyPassword: process.env.APP_RELEASE_KEY_PASSWORD,
			},
		]);
	}

	if (
		process.env.SENTRY_AUTH_TOKEN &&
		process.env.SENTRY_PROJECT &&
		process.env.SENTRY_ORGANIZATION
	) {
		plugins.push([
			"@sentry/react-native/expo",
			{
				url: "https://sentry.io/",
				project: process.env.SENTRY_PROJECT,
				organization: process.env.SENTRY_ORGANIZATION,
			},
		]);
	}

	return withPlugins(
		{
			...config,
			name: "SeekMate",
			slug: "seekmate",
			platforms: ["android", "ios"],
			userInterfaceStyle: "automatic",
			icon: "./assets/app/adaptive-icon.png",
			ios: {
				bundleIdentifier: PackageIdentifier,
				buildNumber: String(VersionCode),
				supportsTablet: false,
			},
			android: {
				package: PackageIdentifier,
				versionCode: VersionCode,
				googleServicesFile: process.env.APP_GOOGLE_SERVICES_FILE || undefined,
			},
			extra,
			updates: {
				enabled: false,
			},
		},
		plugins,
	);
};

export default config;
