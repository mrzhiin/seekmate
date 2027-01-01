import IconAlertTriangle from "@tabler/icons-react-native/IconAlertTriangle";
import IconCircleCheck from "@tabler/icons-react-native/IconCircleCheck";
import IconCircleX from "@tabler/icons-react-native/IconCircleX";
import IconInfoCircle from "@tabler/icons-react-native/IconInfoCircle";
import { useMemo } from "react";
import {
	ActivityIndicator,
	type BoxShadowValue,
	StyleSheet,
} from "react-native";
import {
	Easing,
	type EntryExitAnimationFunction,
	withTiming,
} from "react-native-reanimated";
import {
	Toaster as SNToaster,
	type SwipeDirection,
	type ToastAnimation,
	type ToasterProps,
	toast,
} from "sonner-native";
import { useResolveClassNames, useUniwind } from "uniwind";
import { useCSSColor } from "@/hooks/useCSSColor";

const MAX_TOAST_CONTAINER_WIDTH = 420;
const TOAST_ICON_SIZE = 20;
const TOAST_ICON_STROKE_WIDTH = 2;
const CLOSE_BUTTON_SIZE = 20;

const SWIPE_DIRECTIONS: SwipeDirection[] = ["top", "right", "bottom", "left"];

const LIGHT_TOAST_SHADOW: readonly BoxShadowValue[] = [
	{
		offsetX: 0,
		offsetY: 2,
		blurRadius: 16,
		spreadDistance: -2,
		color: "rgba(0, 0, 0, 0.08)",
	},
	{
		offsetX: 0,
		offsetY: 2,
		blurRadius: 6,
		spreadDistance: -1,
		color: "rgba(0, 0, 0, 0.04)",
	},
];

const DARK_TOAST_SHADOW: readonly BoxShadowValue[] = [
	{
		offsetX: 0,
		offsetY: 6,
		blurRadius: 20,
		spreadDistance: -2,
		color: "rgba(0, 0, 0, 0.4)",
	},
	{
		offsetX: 0,
		offsetY: 2,
		blurRadius: 8,
		spreadDistance: -1,
		color: "rgba(0, 0, 0, 0.24)",
	},
];

const ENTER_EASING = Easing.bezierFn(0.22, 1, 0.36, 1);
const EXIT_EASING = Easing.bezierFn(0.4, 0, 0.2, 1);

const toastEntering: EntryExitAnimationFunction = () => {
	"worklet";
	return {
		initialValues: {
			opacity: 0,
			transform: [{ translateY: -14 }, { scale: 0.96 }],
		},
		animations: {
			opacity: withTiming(1, { duration: 260, easing: ENTER_EASING }),
			transform: [
				{
					translateY: withTiming(0, { duration: 320, easing: ENTER_EASING }),
				},
				{
					scale: withTiming(1, { duration: 320, easing: ENTER_EASING }),
				},
			],
		},
	};
};

const toastExiting: EntryExitAnimationFunction = () => {
	"worklet";
	return {
		initialValues: {
			opacity: 1,
			transform: [{ translateY: 0 }, { scale: 1 }],
		},
		animations: {
			opacity: withTiming(0, { duration: 180, easing: EXIT_EASING }),
			transform: [
				{
					translateY: withTiming(-10, { duration: 220, easing: EXIT_EASING }),
				},
				{
					scale: withTiming(0.97, { duration: 220, easing: EXIT_EASING }),
				},
			],
		},
	};
};

const TOAST_ANIMATION: ToastAnimation = {
	enter: toastEntering,
	exit: toastExiting,
};

const longToastOptions = { duration: 3500 };

const Toaster = () => {
	const { theme } = useUniwind();
	const colorScheme = theme === "dark" ? "dark" : "light";
	const subtleBorderStyle = useResolveClassNames("border-border/50");
	const subtleBorderColor = subtleBorderStyle.borderColor;

	const [
		popoverColor,
		popoverForegroundColor,
		mutedForegroundColor,
		borderColor,
		secondaryColor,
		secondaryForegroundColor,
		fillHoverColor,
		primaryColor,
		destructiveColor,
		successColor,
		warningColor,
	] = useCSSColor([
		"--popover",
		"--popover-foreground",
		"--muted-foreground",
		"--border",
		"--secondary",
		"--secondary-foreground",
		"--fill-hover",
		"--primary",
		"--destructive",
		"--success",
		"--warning",
	]);

	const resolvedBorderColor = subtleBorderColor ?? borderColor;
	const closeButtonBackgroundColor = fillHoverColor ?? secondaryColor;
	const toastShadow =
		colorScheme === "dark" ? DARK_TOAST_SHADOW : LIGHT_TOAST_SHADOW;

	const toastOptions = useMemo<NonNullable<ToasterProps["toastOptions"]>>(
		() => ({
			toastContainerStyle: {
				width: "90%",
				maxWidth: MAX_TOAST_CONTAINER_WIDTH,
				alignSelf: "center",
			},
			style: {
				...(popoverColor ? { backgroundColor: popoverColor } : null),
				borderWidth: StyleSheet.hairlineWidth,
				...(resolvedBorderColor ? { borderColor: resolvedBorderColor } : null),
				borderRadius: 24,
				borderCurve: "continuous",
				paddingHorizontal: 16,
				paddingVertical: 16,
				shadowColor: "transparent",
				shadowOpacity: 0,
				shadowRadius: 0,
				shadowOffset: { width: 0, height: 0 },
				elevation: 0,
				boxShadow: toastShadow,
			},
			toastContentStyle: {
				gap: 10,
			},
			titleStyle: {
				fontSize: 14,
				lineHeight: 20,
				fontWeight: "500",
				...(popoverForegroundColor ? { color: popoverForegroundColor } : null),
				includeFontPadding: false,
				textAlignVertical: "center",
			},
			descriptionStyle: {
				fontSize: 13,
				lineHeight: 18,
				...(mutedForegroundColor ? { color: mutedForegroundColor } : null),
				includeFontPadding: false,
			},
			actionButtonStyle: {
				...(secondaryColor ? { backgroundColor: secondaryColor } : null),
				...(resolvedBorderColor ? { borderColor: resolvedBorderColor } : null),
				borderWidth: StyleSheet.hairlineWidth,
				borderRadius: 999,
				borderCurve: "continuous",
				paddingHorizontal: 12,
				paddingVertical: 5,
			},
			actionButtonTextStyle: {
				fontSize: 13,
				lineHeight: 18,
				fontWeight: "500",
				...(secondaryForegroundColor
					? { color: secondaryForegroundColor }
					: null),
				includeFontPadding: false,
			},
			cancelButtonTextStyle: {
				fontSize: 13,
				lineHeight: 18,
				fontWeight: "500",
				...(mutedForegroundColor ? { color: mutedForegroundColor } : null),
				includeFontPadding: false,
			},
			closeButtonStyle: {
				width: CLOSE_BUTTON_SIZE,
				height: CLOSE_BUTTON_SIZE,
				borderRadius: CLOSE_BUTTON_SIZE / 2,
				alignItems: "center",
				justifyContent: "center",
				...(closeButtonBackgroundColor
					? { backgroundColor: closeButtonBackgroundColor }
					: null),
			},
			closeButtonIconStyle: {
				opacity: 0.75,
				transform: [{ scale: 0.7 }],
			},
		}),
		[
			popoverColor,
			popoverForegroundColor,
			mutedForegroundColor,
			resolvedBorderColor,
			toastShadow,
			secondaryColor,
			secondaryForegroundColor,
			closeButtonBackgroundColor,
		],
	);

	const icons = useMemo<NonNullable<ToasterProps["icons"]>>(
		() => ({
			success: (
				<IconCircleCheck
					size={TOAST_ICON_SIZE}
					strokeWidth={TOAST_ICON_STROKE_WIDTH}
					color={successColor}
				/>
			),
			error: (
				<IconCircleX
					size={TOAST_ICON_SIZE}
					strokeWidth={TOAST_ICON_STROKE_WIDTH}
					color={destructiveColor}
				/>
			),
			warning: (
				<IconAlertTriangle
					size={TOAST_ICON_SIZE}
					strokeWidth={TOAST_ICON_STROKE_WIDTH}
					color={warningColor}
				/>
			),
			info: (
				<IconInfoCircle
					size={TOAST_ICON_SIZE}
					strokeWidth={TOAST_ICON_STROKE_WIDTH}
					color={primaryColor}
				/>
			),
			loading: <ActivityIndicator size="small" color={primaryColor} />,
		}),
		[successColor, destructiveColor, warningColor, primaryColor],
	);

	return (
		<SNToaster
			gap={10}
			theme={colorScheme}
			position="top-center"
			swipeDirections={SWIPE_DIRECTIONS}
			animation={TOAST_ANIMATION}
			toastOptions={toastOptions}
			icons={icons}
			duration={1500}
			closeButton
		/>
	);
};

export { longToastOptions, Toaster, toast };
