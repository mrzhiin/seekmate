import { getSentryExpoConfig } from "@sentry/react-native/metro";
import { withUniwindConfig } from "uniwind/metro";

const sentryExpoConfig = getSentryExpoConfig(__dirname);

const config = withUniwindConfig(sentryExpoConfig, {
	cssEntryFile: "./global.css",
	dtsFile: "./types/uniwind-types.d.ts",
});

export default config;
