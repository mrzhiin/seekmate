import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withSequence,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import { Pressable } from "@/components/pressable";
import { MaterialDesignIcons } from "@/components/ui/materialDesignIcons";
import { Text } from "@/components/ui/text";
import { formatCompactCount } from "./format";

export type InteractionTone = "primary" | "amber";

export type InteractionIcon =
	| "thumb-up"
	| "thumb-up-outline"
	| "food-drumstick"
	| "food-drumstick-outline"
	| "bookmark"
	| "bookmark-outline";

export const InteractionButton = ({
	resetKey,
	icon,
	count,
	active,
	pending,
	tone,
	interactive,
	toggleable = false,
	size = "sm",
	fullWidth = false,
	onPress,
}: {
	resetKey?: string | number | null;
	icon: InteractionIcon;
	count: number;
	active: boolean;
	pending: boolean;
	tone: InteractionTone;
	interactive: boolean;
	toggleable?: boolean;
	size?: "sm" | "md";
	fullWidth?: boolean;
	onPress: () => void;
}) => {
	const scale = useSharedValue(1);

	useEffect(() => {
		void resetKey;
		scale.value = 1;
	}, [resetKey, scale]);

	const animatedIconStyle = useAnimatedStyle(() => ({
		transform: [{ scale: scale.value }],
	}));

	const disabled = !interactive || pending || (!toggleable && active);

	const containerClass = active
		? tone === "primary"
			? "bg-primary/15"
			: "bg-amber-500/15"
		: interactive
			? "bg-secondary"
			: "bg-secondary/50";

	const contentColorClass = active
		? tone === "primary"
			? "text-primary"
			: "text-amber-600 dark:text-amber-400"
		: interactive
			? "text-secondary-foreground dark:text-muted-foreground"
			: "text-muted-foreground";

	const isMd = size === "md";
	const minWidthClass = isMd ? "min-w-22" : "min-w-18";

	return (
		<View
			className={`overflow-hidden rounded-full ${fullWidth ? "flex-1" : minWidthClass} ${containerClass} ${pending ? "opacity-75" : ""}`}
		>
			<Pressable
				accessibilityRole="button"
				accessibilityState={{
					selected: active,
					disabled,
					busy: pending,
				}}
				hitSlop={isMd ? 4 : 6}
				className={`flex-row items-center ${fullWidth ? "justify-center" : ""} ${minWidthClass} ${
					isMd ? "h-10 gap-2 px-4" : "h-8 gap-1.5 px-3"
				}`}
				disabled={disabled}
				onPress={() => {
					scale.value = withSequence(
						withTiming(0.82, { duration: 70 }),
						withSpring(1.2, { damping: 12, stiffness: 320 }),
						withSpring(1, { damping: 14, stiffness: 260 }),
					);
					onPress();
				}}
			>
				<Animated.View style={animatedIconStyle}>
					<MaterialDesignIcons
						name={icon}
						size={isMd ? 18 : 15}
						className={contentColorClass}
					/>
				</Animated.View>
				<Text
					className={`${fullWidth ? "" : "flex-1 text-center"} ${isMd ? "text-sm leading-5" : "text-xs leading-4"} ${active ? "font-semibold" : "font-medium"} ${contentColorClass}`}
					style={{ fontVariant: ["tabular-nums"] }}
				>
					{formatCompactCount(count)}
				</Text>
			</Pressable>
		</View>
	);
};
