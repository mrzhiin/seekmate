import {
	Host as ComposeHost,
	type HostProps as ComposeHostProps,
} from "@expo/ui/jetpack-compose";
import { useMemo } from "react";
import { withUniwind } from "uniwind";
import { useExpoUITheme } from "@/state/theme";

const StyledHost = withUniwind(ComposeHost);

export type HostProps = ComposeHostProps & {
	className?: string;
};

export const Host = ({
	colorScheme,
	seedColor,
	colorOverrides,
	...props
}: HostProps) => {
	const expoUITheme = useExpoUITheme();
	const resolvedColorScheme =
		colorScheme === "light" || colorScheme === "dark"
			? colorScheme
			: expoUITheme.colorScheme;

	const mergedColorOverrides = useMemo(() => {
		if (!expoUITheme.colorOverrides) {
			return colorOverrides;
		}
		if (!colorOverrides) {
			return expoUITheme.colorOverrides;
		}
		return {
			...expoUITheme.colorOverrides,
			...colorOverrides,
		};
	}, [expoUITheme.colorOverrides, colorOverrides]);

	return (
		<StyledHost
			{...props}
			colorScheme={resolvedColorScheme}
			seedColor={seedColor ?? expoUITheme.seedColor}
			colorOverrides={mergedColorOverrides}
		/>
	);
};
