import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useMemo } from "react";
import { useUniwind } from "uniwind";
import { useCSSColor } from "@/hooks/useCSSColor";
import { type ExpoUITheme, ExpoUIThemeContext } from "./context";

export { type ExpoUITheme, useExpoUITheme } from "./context";

export const ThemeProvider = (props: React.PropsWithChildren) => {
	const { theme } = useUniwind();
	const [backgroundColor, primaryColor] = useCSSColor([
		"--background",
		"--primary",
	]);

	const colorScheme = theme === "dark" ? "dark" : "light";
	const statusBarStyle =
		theme === "dark" ? "light" : theme === "light" ? "dark" : "auto";

	const expoUITheme = useMemo<ExpoUITheme>(
		() => ({
			colorScheme,
			seedColor: primaryColor,
		}),
		[colorScheme, primaryColor],
	);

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
