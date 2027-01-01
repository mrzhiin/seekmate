import { Pressable as RNPressable } from "react-native";
import type { PressableProps } from "./types";

export type { PressableProps, PressableRef } from "./types";

export const Pressable = ({
	feedback = true,
	rippleBorderless: _rippleBorderless,
	rippleRadius: _rippleRadius,
	android_ripple: _androidRipple,
	disabled,
	style,
	...props
}: PressableProps) => {
	const resolvedStyle: PressableProps["style"] =
		!feedback || disabled
			? style
			: (state) => [
					typeof style === "function" ? style(state) : style,
					state.pressed ? { opacity: 0.65 } : undefined,
				];

	return <RNPressable {...props} disabled={disabled} style={resolvedStyle} />;
};
