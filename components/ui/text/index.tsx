import {
	Text as NativeExpoText,
	type TextProps as NativeExpoTextProps,
} from "@expo/ui";
import { cn } from "cnfast";
import { Text as RNText, type TextProps } from "react-native";
import { useUniversalStyle } from "@/hooks/useUniversalStyle";

export const TextClassName = "text-sm font-medium text-foreground";

export const Text = ({ style, children, className, ...props }: TextProps) => {
	return (
		<RNText
			{...props}
			style={[{ includeFontPadding: false }, style]}
			className={cn(TextClassName, className)}
		>
			{children}
		</RNText>
	);
};

export interface ExpoTextProps extends NativeExpoTextProps {
	className?: string;
}

export const ExpoText = ({
	className,
	style,
	textStyle,
	...props
}: ExpoTextProps) => {
	const { style: resolvedStyle, textStyle: resolvedTextStyle } =
		useUniversalStyle(className, style, textStyle);

	return (
		<NativeExpoText
			{...props}
			style={resolvedStyle}
			textStyle={resolvedTextStyle}
		/>
	);
};
