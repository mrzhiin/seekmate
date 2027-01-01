import {
	Button as NativeExpoButton,
	type ButtonProps as NativeExpoButtonProps,
} from "@expo/ui";
import { useUniversalStyle } from "@/hooks/useUniversalStyle";

export interface ExpoButtonProps extends NativeExpoButtonProps {
	className?: string;
}

export const ExpoButton = ({ className, style, ...props }: ExpoButtonProps) => {
	const { style: resolvedStyle } = useUniversalStyle(className, style);

	return <NativeExpoButton {...props} style={resolvedStyle} />;
};
