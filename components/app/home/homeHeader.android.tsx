import { Header } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import IconSearch from "@tabler/icons-react-native/IconSearch";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
	type ComponentProps,
	type ComponentRef,
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, {
	Extrapolation,
	interpolate,
	type SharedValue,
	useAnimatedReaction,
	useAnimatedStyle,
	useDerivedValue,
	useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useUniwind } from "uniwind";
import { useHomeHeader } from "@/components/app/home/homeHeaderContext";
import { Pressable } from "@/components/pressable";
import { Icon } from "@/components/ui/icon";
import { ScreenName } from "@/stack/screenName";

// Match X's ~12dp frosted glass blur (72 / 6 = 12dp on Android RenderEffect)
const BLUR_INTENSITY = 72;
const BLUR_REDUCTION_FACTOR = 6;
const HEADER_TITLE_STYLE = { fontSize: 21, fontWeight: "700" } as const;
const SEARCH_BUTTON_STYLE = { height: 40, aspectRatio: 1 } as const;
const DARK_GRADIENT_COLORS = [
	"rgba(23, 23, 23, 1)",
	"rgba(23, 23, 23, 0.85)",
	"rgba(23, 23, 23, 0.35)",
	"rgba(23, 23, 23, 0)",
] as const;
const LIGHT_GRADIENT_COLORS = [
	"rgba(255, 255, 255, 1)",
	"rgba(255, 255, 255, 0.9)",
	"rgba(255, 255, 255, 0.58)",
	"rgba(255, 255, 255, 0.28)",
] as const;
const HEADER_GRADIENT_LOCATIONS = [0, 0.38, 0.68, 1] as const;
const DARK_SCRIM_COLORS = [
	"rgba(23, 23, 23, 0.96)",
	"rgba(23, 23, 23, 0.82)",
	"rgba(23, 23, 23, 0)",
] as const;
const LIGHT_SCRIM_COLORS = [
	"rgba(255, 255, 255, 0.98)",
	"rgba(255, 255, 255, 0.86)",
	"rgba(255, 255, 255, 0)",
] as const;
const SCRIM_LOCATIONS = [0, 0.65, 1] as const;

const ControlledBlurView = ({
	isBlurActiveSV,
	blurTarget,
	blurEnabled,
	tint,
	style,
	children,
}: {
	isBlurActiveSV: SharedValue<boolean>;
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	blurEnabled: boolean;
	tint: "dark" | "default";
	style: ComponentProps<typeof BlurView>["style"];
	children: ReactNode;
}) => {
	const [isBlurActive, setIsBlurActive] = useState(false);

	useAnimatedReaction(
		() => isBlurActiveSV.value,
		(current, previous) => {
			if (current !== previous) {
				scheduleOnRN(setIsBlurActive, current);
			}
		},
	);

	return (
		<BlurView
			blurTarget={blurTarget}
			blurMethod={blurEnabled ? "dimezisBlurViewSdk31Plus" : "none"}
			intensity={isBlurActive ? BLUR_INTENSITY : 0}
			blurReductionFactor={BLUR_REDUCTION_FACTOR}
			tint={tint}
			style={style}
		>
			{children}
		</BlurView>
	);
};

export const HomeHeader = ({
	blurTargetRef,
	pageBackgroundColor,
	children,
}: {
	blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
	pageBackgroundColor: string;
	children: ReactNode;
}) => {
	const navigation = useNavigation(ScreenName.Home);
	const { t } = useTranslation();
	const { theme } = useUniwind();
	const insets = useSafeAreaInsets();
	const isDark = theme === "dark";
	const {
		headerHeightSV,
		headerTranslateY,
		scrollProgress,
		handleHeaderLayout,
	} = useHomeHeader();
	const [blurEnabled, setBlurEnabled] = useState(false);
	const blurEnabledSV = useSharedValue(false);

	useEffect(() => {
		const frameId = requestAnimationFrame(() => {
			setBlurEnabled(true);
			blurEnabledSV.value = true;
		});

		return () => {
			cancelAnimationFrame(frameId);
		};
	}, [blurEnabledSV]);

	const headerContentOpacity = useDerivedValue(() => {
		const height = headerHeightSV.value;
		if (height <= 0) {
			return 1;
		}

		return interpolate(
			headerTranslateY.value,
			[-height * 0.72, 0],
			[0, 1],
			Extrapolation.CLAMP,
		);
	});

	const statusBarScrimOpacity = useDerivedValue(() => {
		const height = headerHeightSV.value;
		if (height <= 0) {
			return 0;
		}

		return interpolate(
			headerTranslateY.value,
			[-height, -height * 0.25],
			[1, 0],
			Extrapolation.CLAMP,
		);
	});

	const isBlurActiveSV = useDerivedValue(() => {
		const height = headerHeightSV.value;
		const isHeaderVisible = height <= 0 || headerTranslateY.value > -height + 1;
		return blurEnabledSV.value && isHeaderVisible && scrollProgress.value > 0;
	});

	const headerAnimatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: headerTranslateY.value }],
	}));

	const headerContentAnimatedStyle = useAnimatedStyle(() => ({
		opacity: headerContentOpacity.value,
	}));

	const statusBarScrimAnimatedStyle = useAnimatedStyle(() => ({
		opacity: statusBarScrimOpacity.value,
	}));

	const topSolidBackdropAnimatedStyle = useAnimatedStyle(() => ({
		opacity: 1 - scrollProgress.value,
	}));

	const bottomDividerAnimatedStyle = useAnimatedStyle(() => ({
		opacity: scrollProgress.value,
	}));

	const renderHeaderRight = useCallback(() => {
		return (
			<View
				className="mr-4 overflow-hidden rounded-full"
				style={{
					backgroundColor: isDark
						? "rgba(255, 255, 255, 0.08)"
						: "rgba(0, 0, 0, 0.05)",
				}}
			>
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={t("search.placeholder")}
					className="items-center justify-center"
					style={SEARCH_BUTTON_STYLE}
					onPress={() => {
						navigation.navigate(ScreenName.Search);
					}}
				>
					<Icon as={IconSearch} size={22} />
				</Pressable>
			</View>
		);
	}, [isDark, navigation, t]);

	return (
		<>
			{insets.top > 0 ? (
				<Animated.View
					pointerEvents="none"
					style={[
						styles.statusBarScrim,
						{ height: insets.top + 14 },
						statusBarScrimAnimatedStyle,
					]}
				>
					<LinearGradient
						colors={isDark ? DARK_SCRIM_COLORS : LIGHT_SCRIM_COLORS}
						locations={SCRIM_LOCATIONS}
						style={StyleSheet.absoluteFill}
					/>
				</Animated.View>
			) : null}
			<Animated.View
				onLayout={handleHeaderLayout}
				style={[styles.floatingHeader, headerAnimatedStyle]}
			>
				<ControlledBlurView
					isBlurActiveSV={isBlurActiveSV}
					blurTarget={blurTargetRef}
					blurEnabled={blurEnabled}
					tint={isDark ? "dark" : "default"}
					style={styles.blurHeader}
				>
					<LinearGradient
						pointerEvents="none"
						colors={isDark ? DARK_GRADIENT_COLORS : LIGHT_GRADIENT_COLORS}
						locations={HEADER_GRADIENT_LOCATIONS}
						style={StyleSheet.absoluteFill}
					/>
					<Animated.View
						pointerEvents="none"
						style={[
							StyleSheet.absoluteFill,
							{ backgroundColor: pageBackgroundColor },
							topSolidBackdropAnimatedStyle,
						]}
					/>
					<Animated.View
						renderToHardwareTextureAndroid
						style={headerContentAnimatedStyle}
					>
						<Header
							title={t("common.appName")}
							headerTransparent
							headerShadowVisible={false}
							headerTitleStyle={HEADER_TITLE_STYLE}
							headerRight={renderHeaderRight}
						/>
						{children}
					</Animated.View>
					<Animated.View
						pointerEvents="none"
						style={[
							styles.bottomDivider,
							{
								backgroundColor: isDark
									? "rgba(255, 255, 255, 0.12)"
									: "rgba(0, 0, 0, 0.08)",
							},
							bottomDividerAnimatedStyle,
						]}
					/>
				</ControlledBlurView>
			</Animated.View>
		</>
	);
};

const styles = StyleSheet.create({
	statusBarScrim: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		zIndex: 9,
	},
	floatingHeader: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		zIndex: 10,
	},
	blurHeader: {
		overflow: "hidden",
	},
	bottomDivider: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		height: StyleSheet.hairlineWidth,
	},
});
