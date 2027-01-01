import {
	MaterialTopTabBar,
	type MaterialTopTabBarProps,
} from "@react-navigation/material-top-tabs";
import IconMessage2 from "@tabler/icons-react-native/IconMessage2";
import IconNews from "@tabler/icons-react-native/IconNews";
import {
	createContext,
	useCallback,
	useContext,
	useLayoutEffect,
	useMemo,
	useSyncExternalStore,
} from "react";
import {
	type ColorValue,
	Animated as RNAnimated,
	StyleSheet,
	Text,
} from "react-native";
import { getCategoryIcon } from "@/components/icon/CategoryIcon";

export type TabBarBridgeStore = {
	props: MaterialTopTabBarProps | null;
	listeners: Set<() => void>;
};

const TabBarContext = createContext<MaterialTopTabBarProps | null>(null);

const getTabIcon = (name: string) => {
	switch (name) {
		case "newPosts":
			return IconNews;
		case "newReplies":
			return IconMessage2;
		default:
			return getCategoryIcon(name);
	}
};

const TAB_ICON_SIZE = 20;
const TAB_ICON_GAP = 6;
const TAB_ICON_SLOT = TAB_ICON_SIZE + TAB_ICON_GAP;
const TAB_BAR_LABEL_STYLE = {
	fontSize: 15,
	fontWeight: "700",
	textTransform: "none",
} as const;

export const TabBarBridge = ({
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

export const AnimatedTabLabel = ({
	routeName,
	label,
	color,
}: {
	routeName: string;
	label: string;
	color: ColorValue;
}) => {
	const tabBar = useContext(TabBarContext);
	const position = tabBar?.position;
	const tabIndex = tabBar?.state.routeNames.indexOf(routeName) ?? -1;
	// const iconName = getTabIconName(routeName);
	const Icon = getTabIcon(routeName);

	const animatedStyles = useMemo(() => {
		if (!Icon || !position || tabIndex < 0) {
			return null;
		}

		const progress = position.interpolate({
			inputRange: [tabIndex - 1, tabIndex, tabIndex + 1],
			outputRange: [0, 1, 0],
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
	}, [Icon, position, tabIndex]);

	const text = (
		<Text numberOfLines={1} style={[TAB_BAR_LABEL_STYLE, { color }]}>
			{label}
		</Text>
	);

	if (!Icon) {
		return text;
	}

	return (
		<RNAnimated.View style={[styles.tabLabelRow, animatedStyles?.row]}>
			<RNAnimated.View style={[styles.tabLabelIcon, animatedStyles?.icon]}>
				<Icon size={TAB_ICON_SIZE} color={color} strokeWidth={1.7} />
			</RNAnimated.View>
			{text}
		</RNAnimated.View>
	);
};

export const FloatingTabBarSlot = ({ store }: { store: TabBarBridgeStore }) => {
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

	if (!tabBarProps) {
		return null;
	}

	return (
		<TabBarContext.Provider value={tabBarProps}>
			<MaterialTopTabBar {...tabBarProps} />
		</TabBarContext.Provider>
	);
};

const styles = StyleSheet.create({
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
