import {
	type TextInputRef as ExpoTextInputRef,
	TextInput as NativeExpoTextInput,
	type TextInputProps as NativeExpoTextInputProps,
} from "@expo/ui";
import { cn } from "cnfast";
import type { ComponentRef, Ref } from "react";
import { TextInput as RNTextInput, type TextInputProps } from "react-native";
import { useCSSColor } from "@/hooks/useCSSColor";
import { useUniversalStyle } from "@/hooks/useUniversalStyle";

export const TextInputClassName = "text-[15px] leading-5 text-foreground";

export type TextInputRef = ComponentRef<typeof RNTextInput>;

export interface AppTextInputProps extends TextInputProps {
	ref?: Ref<TextInputRef>;
	invalid?: boolean;
}

export const TextInput = ({
	style,
	className,
	invalid = false,
	placeholderTextColorClassName,
	selectionColorClassName = "accent-primary",
	cursorColorClassName = "accent-primary",
	...props
}: AppTextInputProps) => {
	return (
		<RNTextInput
			{...props}
			placeholderTextColorClassName={
				placeholderTextColorClassName ??
				(invalid ? "accent-destructive" : "accent-muted-foreground")
			}
			selectionColorClassName={selectionColorClassName}
			cursorColorClassName={cursorColorClassName}
			style={[{ includeFontPadding: false }, style]}
			className={cn(TextInputClassName, className)}
		/>
	);
};

export type { ExpoTextInputRef };

export interface ExpoTextInputProps extends NativeExpoTextInputProps {
	className?: string;
	invalid?: boolean;
}

export const ExpoTextInput = ({
	className,
	invalid = false,
	style,
	textStyle,
	placeholderTextColor,
	selectionColor,
	cursorColor,
	...props
}: ExpoTextInputProps) => {
	const [
		foregroundColor,
		mutedForegroundColor,
		primaryColor,
		destructiveColor,
	] = useCSSColor([
		"--foreground",
		"--muted-foreground",
		"--primary",
		"--destructive",
	]);
	const { style: resolvedStyle, textStyle: resolvedTextStyle } =
		useUniversalStyle(className, style, textStyle);

	return (
		<NativeExpoTextInput
			{...props}
			placeholderTextColor={
				placeholderTextColor ??
				(invalid ? destructiveColor : mutedForegroundColor)
			}
			selectionColor={selectionColor ?? primaryColor}
			cursorColor={cursorColor ?? primaryColor}
			style={resolvedStyle}
			textStyle={{
				color: foregroundColor,
				...resolvedTextStyle,
			}}
		/>
	);
};
