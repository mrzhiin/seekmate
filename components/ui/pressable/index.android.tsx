import { Pressable as RNPressable } from "react-native";
import { useCSSColor } from "@/hooks/useCSSColor";
import type { PressableProps } from "./types";

export type { PressableProps, PressableRef } from "./types";

export const Pressable = ({
	feedback = true,
	rippleBorderless = false,
	rippleRadius,
	android_ripple,
	disabled,
	...props
}: PressableProps) => {
	const rippleColor = useCSSColor("--fill-hover");

	const resolvedRipple =
		android_ripple !== undefined
			? android_ripple
			: feedback && !disabled
				? {
						color: rippleColor,
						borderless: rippleBorderless,
						...(rippleRadius !== undefined ? { radius: rippleRadius } : {}),
					}
				: undefined;

	return (
		<RNPressable
			{...props}
			disabled={disabled}
			android_ripple={resolvedRipple}
		/>
	);
};
