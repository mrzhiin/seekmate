import type { MaterialColors } from "@expo/ui/jetpack-compose";
import * as NavigationBar from "expo-navigation-bar";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useMemo } from "react";
import { useUniwind } from "uniwind";
import { useCSSColor } from "@/hooks/useCSSColor";
import { asRgbaHex, type ExpoUITheme, ExpoUIThemeContext } from "./context";

export { type ExpoUITheme, useExpoUITheme } from "./context";

const omitUndefined = <T extends Record<string, unknown>>(obj: T) =>
	Object.fromEntries(
		Object.entries(obj).filter(([, value]) => value !== undefined),
	) as Partial<T>;

export const ThemeProvider = (props: React.PropsWithChildren) => {
	const { theme } = useUniwind();
	const [
		backgroundColor,
		foregroundColor,
		cardColor,
		cardForegroundColor,
		primaryColor,
		primaryForegroundColor,
		secondaryColor,
		secondaryForegroundColor,
		surfaceSecondaryColor,
		mutedForegroundColor,
		sidebarAccentColor,
		sidebarAccentForegroundColor,
		borderColor,
		inputColor,
		destructiveColor,
		destructiveForegroundColor,
	] = useCSSColor([
		"--background",
		"--foreground",
		"--card",
		"--card-foreground",
		"--primary",
		"--primary-foreground",
		"--secondary",
		"--secondary-foreground",
		"--surface-secondary",
		"--muted-foreground",
		"--sidebar-accent",
		"--sidebar-accent-foreground",
		"--border",
		"--input",
		"--destructive",
		"--destructive-foreground",
	]);

	const colorScheme = theme === "dark" ? "dark" : "light";
	const statusBarStyle =
		theme === "dark" ? "light" : theme === "light" ? "dark" : "auto";
	const navigationBarStyle = statusBarStyle;

	const expoUITheme = useMemo<ExpoUITheme>(() => {
		const colorOverrides: Partial<MaterialColors> = omitUndefined({
			primary: asRgbaHex(primaryColor),
			onPrimary: asRgbaHex(primaryForegroundColor),
			primaryContainer: asRgbaHex(sidebarAccentColor),
			onPrimaryContainer: asRgbaHex(sidebarAccentForegroundColor),
			secondary: asRgbaHex(secondaryColor),
			onSecondary: asRgbaHex(secondaryForegroundColor),
			secondaryContainer: asRgbaHex(sidebarAccentColor),
			onSecondaryContainer: asRgbaHex(sidebarAccentForegroundColor),
			background: asRgbaHex(backgroundColor),
			onBackground: asRgbaHex(foregroundColor),
			surface: asRgbaHex(cardColor),
			onSurface: asRgbaHex(cardForegroundColor),
			surfaceVariant: asRgbaHex(surfaceSecondaryColor),
			onSurfaceVariant: asRgbaHex(mutedForegroundColor),
			surfaceContainer: asRgbaHex(surfaceSecondaryColor),
			surfaceContainerLow: asRgbaHex(cardColor),
			surfaceContainerHigh: asRgbaHex(secondaryColor),
			outline: asRgbaHex(inputColor),
			outlineVariant: asRgbaHex(borderColor),
			error: asRgbaHex(destructiveColor),
			onError: asRgbaHex(destructiveForegroundColor),
		});

		return {
			colorScheme,
			seedColor: primaryColor,
			colorOverrides,
		};
	}, [
		colorScheme,
		backgroundColor,
		foregroundColor,
		cardColor,
		cardForegroundColor,
		primaryColor,
		primaryForegroundColor,
		secondaryColor,
		secondaryForegroundColor,
		surfaceSecondaryColor,
		mutedForegroundColor,
		sidebarAccentColor,
		sidebarAccentForegroundColor,
		borderColor,
		inputColor,
		destructiveColor,
		destructiveForegroundColor,
	]);

	useEffect(() => {
		NavigationBar.setStyle(navigationBarStyle);
	}, [navigationBarStyle]);

	useEffect(() => {
		if (backgroundColor) {
			SystemUI.setBackgroundColorAsync(backgroundColor);
		}
	}, [backgroundColor]);

	return (
		<ExpoUIThemeContext.Provider value={expoUITheme}>
			<StatusBar animated style={statusBarStyle} />
			{props.children}
		</ExpoUIThemeContext.Provider>
	);
};
