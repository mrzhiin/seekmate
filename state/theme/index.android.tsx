import * as NavigationBar from "expo-navigation-bar";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { useCSSVariable, useUniwind } from "uniwind";

export const ThemeProvider = (props: React.PropsWithChildren) => {
	const { theme } = useUniwind();
	const backgroundColor = useCSSVariable("--color-background");
	const statusBarStyle =
		theme === "dark" ? "light" : theme === "light" ? "dark" : "auto";
	const navigationBarStyle = statusBarStyle;

	useEffect(() => {
		NavigationBar.setStyle(navigationBarStyle);
	}, [navigationBarStyle]);

	useEffect(() => {
		if (typeof backgroundColor === "string") {
			SystemUI.setBackgroundColorAsync(backgroundColor);
		}
	}, [backgroundColor]);

	return (
		<>
			<StatusBar animated style={statusBarStyle} />
			{props.children}
		</>
	);
};
