import {
	Host as SwiftUIHost,
	type HostProps as SwiftUIHostProps,
} from "@expo/ui/swift-ui";
import type { ColorSchemeName } from "react-native";
import { withUniwind } from "uniwind";
import { useExpoUITheme } from "@/state/theme";

const StyledHost = withUniwind(SwiftUIHost);

export type HostProps = Omit<SwiftUIHostProps, "colorScheme"> & {
	colorScheme?: ColorSchemeName;
	className?: string;
};

export const Host = ({ colorScheme, seedColor, ...props }: HostProps) => {
	const expoUITheme = useExpoUITheme();
	const resolvedColorScheme =
		colorScheme === "light" || colorScheme === "dark"
			? colorScheme
			: expoUITheme.colorScheme;

	return (
		<StyledHost
			{...props}
			colorScheme={resolvedColorScheme}
			seedColor={seedColor ?? expoUITheme.seedColor}
		/>
	);
};
