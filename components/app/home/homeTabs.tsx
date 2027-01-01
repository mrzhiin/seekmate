import {
	createMaterialTopTabNavigator,
	type MaterialTopTabBarProps,
} from "@react-navigation/material-top-tabs";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useHomeHeader } from "@/components/app/home/homeHeaderContext";
import {
	CategoryPostsScreen,
	type HomeTabParams,
	NewPostsScreen,
	PostsSortByReplyTime,
} from "@/components/app/home/homePostLists";
import {
	AnimatedTabLabel,
	TabBarBridge,
	type TabBarBridgeStore,
} from "@/components/app/home/homeTabBar";
import { useCSSVariableString } from "@/hooks/useStyle";
import { CategoriesStore } from "@/store/categoriesStore";

const Tab = createMaterialTopTabNavigator<HomeTabParams>();

const TAB_BAR_STYLE = {
	backgroundColor: "transparent",
	elevation: 0,
	shadowOpacity: 0,
	borderBottomWidth: 0,
} as const;

export const HomeTabs = ({
	pageBackgroundColor,
	tabBarStore,
	onCategoryLongPress,
}: {
	pageBackgroundColor: string;
	tabBarStore: TabBarBridgeStore;
	onCategoryLongPress: (slug: string) => void;
}) => {
	const { t } = useTranslation();
	const pinnedCategories = useStore(CategoriesStore, (s) => s.pinnedCategories);
	const hasPinnedCategories = pinnedCategories.length > 0;
	const primaryColor = useCSSVariableString("--color-primary");
	const foregroundColor = useCSSVariableString("--color-foreground");
	const mutedForegroundColor = useCSSVariableString("--color-muted-foreground");
	const { showHeader, handleHomeTabRepeatPress } = useHomeHeader();

	const renderTabBar = useCallback(
		(props: MaterialTopTabBarProps) => (
			<TabBarBridge tabBarProps={props} store={tabBarStore} />
		),
		[tabBarStore],
	);

	return (
		<Tab.Navigator
			style={{ flex: 1, backgroundColor: pageBackgroundColor }}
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
			screenOptions={({ route }) => ({
				lazy: true,
				// Keep visited lists subscribed so switching tabs doesn't refetch every page.
				inactiveBehavior: "none",
				tabBarRepeatedPressBehavior: { scrollToTop: false },
				sceneStyle: { backgroundColor: pageBackgroundColor },
				tabBarVariant: "secondary",
				tabBarScrollEnabled: hasPinnedCategories,
				tabBarItemStyle: {
					width: hasPinnedCategories ? 116 : undefined,
					minHeight: 44,
					paddingHorizontal: 10,
				},
				tabBarLabel: ({ color, children }) => (
					<AnimatedTabLabel
						routeName={route.name}
						label={children}
						color={color}
					/>
				),
				tabBarActiveTintColor: foregroundColor,
				tabBarInactiveTintColor: mutedForegroundColor,
				tabBarIndicatorStyle: {
					backgroundColor: primaryColor,
					height: 3,
					borderRadius: 6,
				},
				tabBarStyle: TAB_BAR_STYLE,
			})}
		>
			<Tab.Screen
				name="newPosts"
				component={NewPostsScreen}
				options={{ title: t("tabs.home.newPosts") }}
			/>
			<Tab.Screen
				name="newReplies"
				component={PostsSortByReplyTime}
				options={{ title: t("tabs.home.newReplies") }}
			/>
			{pinnedCategories.map(({ slug, nameZh }) => (
				<Tab.Screen
					key={slug}
					name={slug}
					component={CategoryPostsScreen}
					initialParams={{ category: slug }}
					options={{ title: nameZh }}
					listeners={{ tabLongPress: () => onCategoryLongPress(slug) }}
				/>
			))}
		</Tab.Navigator>
	);
};
