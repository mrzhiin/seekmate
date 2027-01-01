import { useNavigation } from "@react-navigation/native";
import IconList from "@tabler/icons-react-native/IconList";
import IconPinOff from "@tabler/icons-react-native/IconPinOff";
import { BlurTargetView } from "expo-blur";
import { type ComponentRef, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { View } from "react-native";
import { SafeAreaView as RNScreensSafeAreaView } from "react-native-screens/experimental";
import { useUniwind } from "uniwind";
import { useStore } from "zustand";
import { HomeHeader } from "@/components/app/home/homeHeader";
import { HomeHeaderProvider } from "@/components/app/home/homeHeaderContext";
import {
	FloatingTabBarSlot,
	type TabBarBridgeStore,
} from "@/components/app/home/homeTabBar";
import { HomeTabs } from "@/components/app/home/homeTabs";
import { NewPostButton } from "@/components/app/home/newPostButton";
import { TrueSheetMenu } from "@/components/trueSheet";
import { useCSSVariableString } from "@/hooks/useStyle";
import { ScreenName } from "@/stack/screenName";
import { CategoriesStore } from "@/store/categoriesStore";

const Screen = () => {
	const navigation = useNavigation(ScreenName.Home);
	const { t } = useTranslation();
	const { theme } = useUniwind();
	const unpinCategory = useStore(CategoriesStore, (s) => s.unpinCategory);
	const trueSheetMenuRef = useRef<TrueSheetMenu>(null);
	const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
	const [tabBarStore] = useState<TabBarBridgeStore>(() => ({
		props: null,
		listeners: new Set(),
	}));
	const [currentSlug, setCurrentSlug] = useState<string | null>(null);
	const backgroundColor = useCSSVariableString("--color-background");
	const pageBackgroundColor =
		backgroundColor ?? (theme === "dark" ? "#171717" : "#ffffff");
	const pageStyle = { flex: 1, backgroundColor: pageBackgroundColor };

	return (
		<RNScreensSafeAreaView
			edges={{ top: false, bottom: true }}
			style={pageStyle}
		>
			<HomeHeaderProvider>
				<BlurTargetView ref={blurTargetRef} style={pageStyle}>
					<HomeTabs
						pageBackgroundColor={pageBackgroundColor}
						tabBarStore={tabBarStore}
						onCategoryLongPress={(slug) => {
							setCurrentSlug(slug);
							trueSheetMenuRef.current?.present();
						}}
					/>
				</BlurTargetView>
				<HomeHeader
					blurTargetRef={blurTargetRef}
					pageBackgroundColor={pageBackgroundColor}
				>
					<FloatingTabBarSlot store={tabBarStore} />
				</HomeHeader>
			</HomeHeaderProvider>
			<NewPostButton />
			<TrueSheetMenu
				ref={trueSheetMenuRef}
				menus={[
					{
						key: "unpin",
						label: t("tabs.categories.unpin"),
						icon: IconPinOff,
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
						icon: IconList,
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

export default Screen;
