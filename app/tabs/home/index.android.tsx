import { FloatingActionButton, Host, Icon } from "@expo/ui/jetpack-compose";
import { clip, Shapes } from "@expo/ui/jetpack-compose/modifiers";
import RNMaterialDesignIcons, {
	type MaterialDesignIconsIconName,
} from "@react-native-vector-icons/material-design-icons";
import { Header } from "@react-navigation/elements";
import {
	createMaterialTopTabNavigator,
	MaterialTopTabBar,
	type MaterialTopTabBarProps,
	type MaterialTopTabScreenProps,
} from "@react-navigation/material-top-tabs";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { BlurTargetView, BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
	type ComponentProps,
	type ComponentRef,
	createContext,
	type ReactNode,
	type RefObject,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { useTranslation } from "react-i18next";
import {
	type LayoutChangeEvent,
	Animated as RNAnimated,
	StyleSheet,
	Text,
	View,
} from "react-native";
import Animated, {
	Easing,
	Extrapolation,
	interpolate,
	type SharedValue,
	useAnimatedReaction,
	useAnimatedScrollHandler,
	useAnimatedStyle,
	useDerivedValue,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SafeAreaView as RNScreensSafeAreaView } from "react-native-screens/experimental";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames, useUniwind } from "uniwind";
import { useStore } from "zustand";
import { getCategoryIconName } from "@/components/icon/CategoryIcon";
import { PostList, type PostListRef } from "@/components/post/postList";
import { Pressable } from "@/components/pressable";
import { TrueSheetMenu } from "@/components/trueSheet";
import { MaterialDesignIcons } from "@/components/ui/materialDesignIcons";
import { useCSSVariableString } from "@/hooks/useStyle";
import { ScreenName } from "@/stack/screenName";
import { CategoriesStore } from "@/store/categoriesStore";
import { userStore } from "@/store/userStore";

type HomeTabParams = Record<string, { category?: string } | undefined>;

type HomeHeaderContextValue = {
	headerHeight: number;
	headerHeightSV: SharedValue<number>;
	headerTranslateY: SharedValue<number>;
	scrollProgress: SharedValue<number>;
	isProgrammaticScrolling: SharedValue<boolean>;
	showHeader: () => void;
	registerActiveList: (listRef: RefObject<PostListRef | null>) => void;
	unregisterActiveList: (listRef: RefObject<PostListRef | null>) => void;
};

type TabBarBridgeStore = {
	props: MaterialTopTabBarProps | null;
	listeners: Set<() => void>;
};

type TabBarPositionContextValue = {
	position: MaterialTopTabBarProps["position"];
	routeKeys: string[];
};

const TabBarPositionContext = createContext<TabBarPositionContextValue | null>(
	null,
);

const TAB_ICON_SIZE = 20;
const TAB_ICON_GAP = 6;
const TAB_ICON_SLOT = TAB_ICON_SIZE + TAB_ICON_GAP;
const DEFAULT_HEADER_CONTENT_HEIGHT = 100;
const HEADER_SNAP_DURATION = 180;
const SCROLL_BLUR_DISTANCE = 24;
// Match X's ~12dp frosted glass blur (72 / 6 = 12dp on Android RenderEffect)
const BLUR_INTENSITY = 72;
const BLUR_REDUCTION_FACTOR = 6;
const HEADER_TITLE_STYLE = { fontSize: 21, fontWeight: "700" } as const;
const SEARCH_BUTTON_STYLE = { height: 40, aspectRatio: 1 } as const;
const TAB_BAR_LABEL_STYLE = {
	fontSize: 15,
	fontWeight: "700",
	textTransform: "none",
} as const;
const TAB_BAR_STYLE = {
	backgroundColor: "transparent",
	elevation: 0,
	shadowOpacity: 0,
	borderBottomWidth: 0,
} as const;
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

const HomeHeaderContext = createContext<HomeHeaderContextValue | null>(null);

const Tab = createMaterialTopTabNavigator<HomeTabParams>();

type CategoryPostsScreenProps = MaterialTopTabScreenProps<HomeTabParams>;

const SCROLL_TOP_THRESHOLD = 4;

const useHomePostListProps = () => {
	const context = useContext(HomeHeaderContext);
	const isFocused = useIsFocused();
	const listRef = useRef<PostListRef | null>(null);
	const isFocusedSV = useSharedValue(isFocused);
	const prevScrollY = useSharedValue(0);
	const fallbackHeightSV = useSharedValue(0);
	const fallbackTranslateY = useSharedValue(0);
	const fallbackScrollProgress = useSharedValue(0);
	const fallbackProgrammatic = useSharedValue(false);

	const headerHeightSV = context?.headerHeightSV ?? fallbackHeightSV;
	const headerTranslateY = context?.headerTranslateY ?? fallbackTranslateY;
	const scrollProgress = context?.scrollProgress ?? fallbackScrollProgress;
	const isProgrammaticScrolling =
		context?.isProgrammaticScrolling ?? fallbackProgrammatic;
	const registerActiveList = context?.registerActiveList;
	const unregisterActiveList = context?.unregisterActiveList;

	useEffect(() => {
		isFocusedSV.value = isFocused;
		if (isFocused) {
			registerActiveList?.(listRef);
			const nextProgress = Math.min(
				1,
				Math.max(0, prevScrollY.value / SCROLL_BLUR_DISTANCE),
			);
			if (scrollProgress.value !== nextProgress) {
				scrollProgress.value = nextProgress;
			}
		}

		return () => {
			if (isFocused) {
				unregisterActiveList?.(listRef);
			}
		};
	}, [
		isFocused,
		isFocusedSV,
		prevScrollY,
		registerActiveList,
		scrollProgress,
		unregisterActiveList,
	]);

	const scrollHandler = useAnimatedScrollHandler({
		onBeginDrag: (event) => {
			isProgrammaticScrolling.value = false;
			const y = Math.max(0, event.contentOffset.y);
			prevScrollY.value = y;
			if (isFocusedSV.value) {
				const nextProgress = Math.min(1, y / SCROLL_BLUR_DISTANCE);
				if (scrollProgress.value !== nextProgress) {
					scrollProgress.value = nextProgress;
				}
			}
		},
		onScroll: (event) => {
			if (!isFocusedSV.value) {
				return;
			}

			const height = headerHeightSV.value;
			if (height <= 0) {
				return;
			}

			const y = event.contentOffset.y;
			const clampedY = Math.max(0, y);
			const nextProgress = Math.min(1, clampedY / SCROLL_BLUR_DISTANCE);
			if (scrollProgress.value !== nextProgress) {
				scrollProgress.value = nextProgress;
			}

			if (isProgrammaticScrolling.value) {
				prevScrollY.value = clampedY;
				if (clampedY <= 1) {
					isProgrammaticScrolling.value = false;
				}
				return;
			}

			const maxScrollY = Math.max(
				0,
				event.contentSize.height - event.layoutMeasurement.height,
			);

			if (maxScrollY <= height) {
				prevScrollY.value = clampedY;
				return;
			}

			if (y > maxScrollY) {
				prevScrollY.value = maxScrollY;
				return;
			}

			const delta = clampedY - prevScrollY.value;
			prevScrollY.value = clampedY;

			if (y < 0) {
				if (headerTranslateY.value !== 0) {
					headerTranslateY.value = 0;
				}
				return;
			}

			if (delta === 0) {
				return;
			}

			let nextTranslateY: number;
			if (delta > 0) {
				nextTranslateY = Math.max(-height, headerTranslateY.value - delta);
			} else {
				const minTranslateY = -Math.min(height, clampedY);
				nextTranslateY = Math.max(
					minTranslateY,
					Math.min(0, headerTranslateY.value - delta),
				);
			}

			if (headerTranslateY.value !== nextTranslateY) {
				headerTranslateY.value = nextTranslateY;
			}
		},
		onEndDrag: (event) => {
			if (!isFocusedSV.value) {
				return;
			}

			const velocityY = event.velocity?.y ?? 0;
			if (Math.abs(velocityY) >= 0.05) {
				return;
			}

			const height = headerHeightSV.value;
			const current = headerTranslateY.value;
			if (height <= 0 || current === 0 || current <= -height) {
				return;
			}

			const shouldShow =
				event.contentOffset.y <= height || current > -height * 0.5;
			headerTranslateY.value = withTiming(shouldShow ? 0 : -height, {
				duration: HEADER_SNAP_DURATION,
			});
		},
		onMomentumEnd: (event) => {
			if (!isFocusedSV.value) {
				return;
			}

			const height = headerHeightSV.value;
			const current = headerTranslateY.value;
			if (height <= 0 || current === 0 || current <= -height) {
				return;
			}

			const shouldShow =
				event.contentOffset.y <= height || current > -height * 0.5;
			headerTranslateY.value = withTiming(shouldShow ? 0 : -height, {
				duration: HEADER_SNAP_DURATION,
			});
		},
	});

	return {
		ref: listRef,
		contentTopInset: context?.headerHeight ?? 0,
		onScroll: context ? scrollHandler : undefined,
		disableScrollToTop: true,
	};
};

const NewPostsScreen = () => {
	const listProps = useHomePostListProps();

	return <PostList {...listProps} />;
};

const PostsSortByReplyTime = () => {
	const listProps = useHomePostListProps();

	return <PostList sortBy="replyTime" {...listProps} />;
};

const CategoryPostsScreen = ({ route }: CategoryPostsScreenProps) => {
	const category = route.params?.category;
	const listProps = useHomePostListProps();

	if (!category) {
		return null;
	}

	return <PostList category={category} {...listProps} />;
};

const TabBarBridge = ({
	tabBarProps,
	store,
}: {
	tabBarProps: MaterialTopTabBarProps;
	store: TabBarBridgeStore;
}) => {
	useLayoutEffect(() => {
		store.props = tabBarProps;
		for (const listener of store.listeners) {
			listener();
		}
	}, [store, tabBarProps]);

	return null;
};

const AnimatedTabLabel = ({
	routeKey,
	label,
	color,
	iconName,
}: {
	routeKey: string;
	label: string;
	color: string;
	iconName?: MaterialDesignIconsIconName;
}) => {
	const positionContext = useContext(TabBarPositionContext);

	const animatedStyles = useMemo(() => {
		if (!iconName) {
			return null;
		}

		const routeKeys = positionContext?.routeKeys;
		const position = positionContext?.position;
		const tabIndex = routeKeys ? routeKeys.indexOf(routeKey) : -1;

		if (!position || !routeKeys || tabIndex < 0 || routeKeys.length <= 1) {
			return null;
		}

		const inputRange = routeKeys.map((_, index) => index);
		const progress = position.interpolate({
			inputRange,
			outputRange: inputRange.map((index) => (index === tabIndex ? 1 : 0)),
			extrapolate: "clamp",
		});

		const rowTranslateX = progress.interpolate({
			inputRange: [0, 1],
			outputRange: [-TAB_ICON_SLOT / 2, 0],
			extrapolate: "clamp",
		});

		const iconScale = progress.interpolate({
			inputRange: [0, 1],
			outputRange: [0.55, 1],
			extrapolate: "clamp",
		});

		const iconTranslateX = progress.interpolate({
			inputRange: [0, 1],
			outputRange: [6, 0],
			extrapolate: "clamp",
		});

		return {
			row: {
				transform: [{ translateX: rowTranslateX }],
			},
			icon: {
				opacity: progress,
				transform: [{ translateX: iconTranslateX }, { scale: iconScale }],
			},
		};
	}, [iconName, positionContext, routeKey]);

	if (!iconName) {
		return (
			<Text numberOfLines={1} style={[TAB_BAR_LABEL_STYLE, { color }]}>
				{label}
			</Text>
		);
	}

	return (
		<RNAnimated.View style={[styles.tabLabelRow, animatedStyles?.row]}>
			<RNAnimated.View style={[styles.tabLabelIcon, animatedStyles?.icon]}>
				<MaterialDesignIcons
					name={iconName}
					size={TAB_ICON_SIZE}
					color={color}
				/>
			</RNAnimated.View>
			<Text numberOfLines={1} style={[TAB_BAR_LABEL_STYLE, { color }]}>
				{label}
			</Text>
		</RNAnimated.View>
	);
};

const FloatingTabBarSlot = ({ store }: { store: TabBarBridgeStore }) => {
	const tabBarProps = useSyncExternalStore(
		useCallback(
			(listener) => {
				store.listeners.add(listener);
				return () => {
					store.listeners.delete(listener);
				};
			},
			[store],
		),
		() => store.props,
	);

	const positionContextValue =
		useMemo<TabBarPositionContextValue | null>(() => {
			if (!tabBarProps) {
				return null;
			}

			return {
				position: tabBarProps.position,
				routeKeys: tabBarProps.state.routes.map((route) => route.name),
			};
		}, [tabBarProps]);

	if (!tabBarProps || !positionContextValue) {
		return null;
	}

	return (
		<TabBarPositionContext.Provider value={positionContextValue}>
			<MaterialTopTabBar {...tabBarProps} />
		</TabBarPositionContext.Provider>
	);
};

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

const fabIconSource = RNMaterialDesignIcons.getImageSourceSync(
	"note-plus-outline",
	24,
);

const Screen = () => {
	const navigation = useNavigation();
	const { t } = useTranslation();
	const { theme } = useUniwind();
	const insets = useSafeAreaInsets();
	const isDark = theme === "dark";
	const pinnedCategories = useStore(CategoriesStore, (s) => s.pinnedCategories);
	const unpinCategory = useStore(CategoriesStore, (s) => s.unpinCategory);
	const trueSheetMenuRef = useRef<TrueSheetMenu>(null);
	const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
	const activeListRef = useRef<RefObject<PostListRef | null> | null>(null);
	const tabBarBridgeRef = useRef<TabBarBridgeStore>({
		props: null,
		listeners: new Set(),
	});
	const [currentSlug, setCurrentSlug] = useState<string | null>(null);
	const [blurEnabled, setBlurEnabled] = useState(false);
	const initialHeaderHeight = Math.round(
		insets.top + DEFAULT_HEADER_CONTENT_HEIGHT,
	);
	const [headerHeight, setHeaderHeight] = useState(initialHeaderHeight);
	const headerHeightSV = useSharedValue(initialHeaderHeight);
	const headerTranslateY = useSharedValue(0);
	const scrollProgress = useSharedValue(0);
	const isProgrammaticScrolling = useSharedValue(false);
	const blurEnabledSV = useSharedValue(false);
	const fabHostStyle = useResolveClassNames("absolute bottom-6 right-6");
	const backgroundColor = useCSSVariableString("--color-background");
	const primaryColor = useCSSVariableString("--color-primary");
	const foregroundColor = useCSSVariableString("--color-foreground");
	const mutedForegroundColor = useCSSVariableString("--color-muted-foreground");
	const primaryForegroundColor = useCSSVariableString(
		"--color-primary-foreground",
	);
	const pageBackgroundColor =
		backgroundColor ?? (isDark ? "#171717" : "#ffffff");
	const userId = useStore(userStore, (s) => s.id);

	useEffect(() => {
		const frameId = requestAnimationFrame(() => {
			setBlurEnabled(true);
			blurEnabledSV.value = true;
		});

		return () => {
			cancelAnimationFrame(frameId);
		};
	}, [blurEnabledSV]);

	useLayoutEffect(() => {
		navigation.setOptions({
			headerShown: false,
		});
	}, [navigation]);

	const showHeader = useCallback(() => {
		headerTranslateY.value = withTiming(0, {
			duration: 240,
			easing: Easing.out(Easing.cubic),
		});
	}, [headerTranslateY]);

	const registerActiveList = useCallback(
		(listRef: RefObject<PostListRef | null>) => {
			activeListRef.current = listRef;
		},
		[],
	);

	const unregisterActiveList = useCallback(
		(listRef: RefObject<PostListRef | null>) => {
			if (activeListRef.current === listRef) {
				activeListRef.current = null;
			}
		},
		[],
	);

	const handleHomeTabRepeatPress = useCallback(() => {
		const activeList = activeListRef.current?.current;

		if (!activeList) {
			showHeader();
			return;
		}

		if (activeList.getScrollOffset() > SCROLL_TOP_THRESHOLD) {
			isProgrammaticScrolling.value = true;
			showHeader();
			activeList.scrollToTop();
		} else {
			isProgrammaticScrolling.value = false;
			showHeader();
			activeList.refresh();
		}
	}, [isProgrammaticScrolling, showHeader]);

	useEffect(() => {
		const unsubscribe = navigation.addListener(
			// @ts-expect-error native bottom tab parent emits tabPress
			"tabPress",
			() => {
				if (navigation.isFocused()) {
					handleHomeTabRepeatPress();
				}
			},
		);

		return unsubscribe;
	}, [handleHomeTabRepeatPress, navigation]);

	const handleHeaderLayout = useCallback(
		(event: LayoutChangeEvent) => {
			const measuredHeight = Math.round(event.nativeEvent.layout.height);
			if (measuredHeight > 0 && measuredHeight !== headerHeight) {
				setHeaderHeight(measuredHeight);
				headerHeightSV.value = measuredHeight;
			}
		},
		[headerHeight, headerHeightSV],
	);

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

	const homeHeaderContextValue = useMemo<HomeHeaderContextValue>(
		() => ({
			headerHeight,
			headerHeightSV,
			headerTranslateY,
			scrollProgress,
			isProgrammaticScrolling,
			showHeader,
			registerActiveList,
			unregisterActiveList,
		}),
		[
			headerHeight,
			headerHeightSV,
			headerTranslateY,
			scrollProgress,
			isProgrammaticScrolling,
			showHeader,
			registerActiveList,
			unregisterActiveList,
		],
	);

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
					<MaterialDesignIcons name="magnify" size={22} />
				</Pressable>
			</View>
		);
	}, [isDark, navigation, t]);

	const renderTabBar = useCallback(
		(props: MaterialTopTabBarProps) => (
			<TabBarBridge tabBarProps={props} store={tabBarBridgeRef.current} />
		),
		[],
	);

	return (
		<RNScreensSafeAreaView
			edges={{
				top: false,
				bottom: true,
			}}
			style={[styles.container, { backgroundColor: pageBackgroundColor }]}
		>
			<HomeHeaderContext.Provider value={homeHeaderContextValue}>
				<BlurTargetView
					ref={blurTargetRef}
					style={[styles.blurTarget, { backgroundColor: pageBackgroundColor }]}
				>
					<Tab.Navigator
						style={[
							styles.tabNavigator,
							{ backgroundColor: pageBackgroundColor },
						]}
						tabBar={renderTabBar}
						screenListeners={({ navigation: tabNavigation }) => ({
							tabPress: () => {
								if (tabNavigation.isFocused()) {
									handleHomeTabRepeatPress();
								} else {
									showHeader();
								}
							},
						})}
						screenOptions={{
							sceneStyle: {
								backgroundColor: pageBackgroundColor,
							},
							tabBarItemStyle: {
								width: pinnedCategories.length ? 116 : undefined,
								minHeight: 44,
								paddingVertical: 0,
							},
							tabBarLabelStyle: TAB_BAR_LABEL_STYLE,
							tabBarActiveTintColor: foregroundColor,
							tabBarInactiveTintColor: mutedForegroundColor,
							tabBarIndicatorStyle: {
								backgroundColor: primaryColor,
								height: 3,
								borderRadius: 6,
							},
							tabBarStyle: TAB_BAR_STYLE,
							lazy: true,
							tabBarScrollEnabled: !!pinnedCategories.length,
						}}
					>
						<Tab.Screen
							name="newPosts"
							component={NewPostsScreen}
							options={{
								tabBarLabel: ({ color }) => (
									<AnimatedTabLabel
										routeKey="newPosts"
										label={t("tabs.home.newPosts")}
										color={color}
										iconName="post-outline"
									/>
								),
							}}
						/>
						<Tab.Screen
							name="newReplies"
							component={PostsSortByReplyTime}
							options={{
								tabBarLabel: ({ color }) => (
									<AnimatedTabLabel
										routeKey="newReplies"
										label={t("tabs.home.newReplies")}
										color={color}
										iconName="chat-outline"
									/>
								),
							}}
						/>
						{pinnedCategories.map((x) => {
							const categoryIconName = getCategoryIconName(x.slug);
							return (
								<Tab.Screen
									key={x.slug}
									name={x.slug}
									component={CategoryPostsScreen}
									initialParams={{
										category: x.slug,
									}}
									options={{
										tabBarLabel: ({ color }) => (
											<AnimatedTabLabel
												routeKey={x.slug}
												label={x.nameZh}
												color={color}
												iconName={categoryIconName}
											/>
										),
									}}
									listeners={{
										tabLongPress: () => {
											setCurrentSlug(x.slug);
											trueSheetMenuRef.current?.present();
										},
									}}
								/>
							);
						})}
					</Tab.Navigator>
				</BlurTargetView>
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
							<FloatingTabBarSlot store={tabBarBridgeRef.current} />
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
			</HomeHeaderContext.Provider>
			{userId ? (
				<Host matchContents pointerEvents="box-only" style={fabHostStyle}>
					<FloatingActionButton
						containerColor={primaryColor}
						modifiers={[clip(Shapes.Circle)]}
						onClick={() => {
							navigation.navigate(ScreenName.PostNew);
						}}
					>
						<FloatingActionButton.Icon>
							<Icon
								source={{ uri: fabIconSource.uri }}
								size={24}
								tint={primaryForegroundColor}
							/>
						</FloatingActionButton.Icon>
					</FloatingActionButton>
				</Host>
			) : null}
			<TrueSheetMenu
				ref={trueSheetMenuRef}
				menus={[
					{
						key: "unpin",
						label: t("tabs.categories.unpin"),
						icon: "pin-off",
						onPress: () => {
							if (currentSlug) {
								unpinCategory(currentSlug);
							}

							trueSheetMenuRef.current?.dismiss();
						},
					},
					{
						key: "sort",
						label: t("tabs.categories.sort"),
						icon: "format-list-bulleted",
						onPress: () => {
							navigation.navigate(ScreenName.CategoriesSort);
							trueSheetMenuRef.current?.dismiss();
						},
					},
				]}
			/>
		</RNScreensSafeAreaView>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	blurTarget: {
		flex: 1,
	},
	tabNavigator: {
		flex: 1,
	},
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
	tabLabelRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
	},
	tabLabelIcon: {
		width: TAB_ICON_SIZE,
		height: TAB_ICON_SIZE,
		marginRight: TAB_ICON_GAP,
		alignItems: "center",
		justifyContent: "center",
	},
});

export default Screen;
