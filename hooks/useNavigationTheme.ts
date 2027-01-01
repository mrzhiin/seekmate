import { DarkTheme, DefaultTheme, type Theme } from "@react-navigation/native";
import { useMemo } from "react";
import { useUniwind } from "uniwind";
import { useCSSColor } from "./useCSSColor";

export const useNavigationTheme = () => {
	const { theme } = useUniwind();
	const isDark = theme === "dark";

	const [
		primaryColor,
		backgroundColor,
		_cardColor,
		foregroundColor,
		borderColor,
		destructiveColor,
	] = useCSSColor([
		"--primary",
		"--background",
		"--card",
		"--foreground",
		"--border",
		"--destructive",
	]);

	const navigationTheme = useMemo<Theme>(() => {
		const baseTheme = isDark ? DarkTheme : DefaultTheme;

		return {
			...baseTheme,
			colors: {
				primary: primaryColor ?? baseTheme.colors.primary,
				background: backgroundColor ?? baseTheme.colors.background,
				card: backgroundColor ?? baseTheme.colors.background,
				text: foregroundColor ?? baseTheme.colors.text,
				border: borderColor ?? baseTheme.colors.border,
				notification: destructiveColor ?? baseTheme.colors.notification,
			},
		};
	}, [
		isDark,
		primaryColor,
		backgroundColor,
		foregroundColor,
		borderColor,
		destructiveColor,
	]);

	return navigationTheme;
};
