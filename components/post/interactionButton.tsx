import IconBookmark from "@tabler/icons-react-native/IconBookmark";
import IconMeat from "@tabler/icons-react-native/IconMeat";
import IconThumbUp from "@tabler/icons-react-native/IconThumbUp";
import { useEffect, useRef } from "react";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withSequence,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import { useResolveClassNames } from "uniwind";
import { Pressable } from "@/components/ui/pressable";
import { Text } from "@/components/ui/text";
import { formatCompactCount } from "./format";

export type InteractionTone = "primary" | "amber";

const interactionIcons = {
	upvote: IconThumbUp,
	appreciate: IconMeat,
	favorite: IconBookmark,
};

export type InteractionIcon = keyof typeof interactionIcons;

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
	onPress: () => Promise<void>;
}) => {
	const scale = useSharedValue(1);
	const inFlight = useRef<{ key: typeof resetKey } | null>(null);

	useEffect(() => {
		void resetKey;
		scale.value = 1;
	}, [resetKey, scale]);

	const animatedIconStyle = useAnimatedStyle(() => ({
		transform: [{ scale: scale.value }],
	}));

	const disabled = !interactive || pending || (!toggleable && active);

	const contentColorClass = active
		? tone === "primary"
			? "text-primary"
			: "text-amber-600 dark:text-amber-400"
		: "text-muted-foreground";
	const { color } = useResolveClassNames(contentColorClass);
	const Icon = interactionIcons[icon];
	const isMd = size === "md";

	return (
		<Pressable
			feedback={false}
			accessibilityRole="button"
			accessibilityState={{ selected: active, disabled, busy: pending }}
			hitSlop={isMd ? 4 : 6}
			className={`min-w-12 flex-row items-center gap-1.5 ${isMd ? "h-9" : "h-9"} ${pending ? "opacity-75" : ""}`}
			disabled={disabled}
			onPress={async () => {
				if (disabled || (inFlight.current && inFlight.current.key === resetKey))
					return;

				const task = { key: resetKey };

				inFlight.current = task;
				scale.value = withSequence(
					withTiming(0.82, { duration: 70 }),
					withSpring(1.2, { damping: 12, stiffness: 320 }),
					withSpring(1, { damping: 14, stiffness: 260 }),
				);

				try {
					await onPress();
				} finally {
					if (inFlight.current === task) inFlight.current = null;
				}
			}}
		>
			<Animated.View style={animatedIconStyle}>
				<Icon
					size={16}
					color={color}
					fill={active ? color : "none"}
					strokeWidth={1.8}
				/>
			</Animated.View>
			<Text
				className={`${isMd ? "text-sm leading-5" : "text-[14px] leading-5"} ${active ? "font-normal" : "font-normal"} ${contentColorClass}`}
				style={{ fontVariant: ["tabular-nums"] }}
			>
				{formatCompactCount(count)}
			</Text>
		</Pressable>
	);
};
