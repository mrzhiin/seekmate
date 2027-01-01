import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { ScreenName } from "@/stack/screenName";
import ScreenCategories from "./categories";
import ScreenHome from "./home";
import ScreenMine from "./mine";

export type TabParams = {
	[ScreenName.Home]: undefined;
	[ScreenName.Categories]: undefined;
	[ScreenName.Mine]: undefined;
};

export const RootTabs = createBottomTabNavigator<TabParams>();

const Screen = () => {
	const { t } = useTranslation();

	return (
		<RootTabs.Navigator>
			<RootTabs.Screen
				name={ScreenName.Home}
				component={ScreenHome}
				options={{
					tabBarLabel: t("tabs.home.tab"),
					tabBarRepeatedPressBehavior: {
						scrollToTop: false,
					},
					tabBarIcon: Platform.select({
						ios: {
							type: "sfSymbol",
							name: "house",
						},
						android: {
							type: "materialSymbol",
							name: "home",
						},
					}),
				}}
			/>
			<RootTabs.Screen
				name={ScreenName.Categories}
				component={ScreenCategories}
				options={{
					tabBarLabel: t("tabs.categories.tab"),
					tabBarIcon: Platform.select({
						ios: {
							type: "sfSymbol",
							name: "circle.grid.2x2",
						},
						android: {
							type: "materialSymbol",
							name: "view_cozy",
						},
					}),
				}}
			/>
			<RootTabs.Screen
				name={ScreenName.Mine}
				component={ScreenMine}
				options={{
					tabBarLabel: t("tabs.mine.tab"),
					tabBarIcon: Platform.select({
						ios: {
							type: "sfSymbol",
							name: "person",
						},
						android: {
							type: "materialSymbol",
							name: "person",
						},
					}),
				}}
			/>
		</RootTabs.Navigator>
	);
};

export default Screen;
