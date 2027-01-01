import { Header, HeaderButton } from "@react-navigation/elements";
import { useNavigation, useScrollToTop } from "@react-navigation/native";
import IconSettings from "@tabler/icons-react-native/IconSettings";
import { type ComponentRef, useRef } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView as RNScreensSafeAreaView } from "react-native-screens/experimental";
import { useStore } from "zustand";
import { MineResolver } from "@/components/mine/mineResolver";
import type { MineViewRef } from "@/components/mine/mineView";
import { SignInPrompt } from "@/components/signInPrompt";
import { Icon } from "@/components/ui/icon";
import { useRefresh } from "@/hooks/useRefresh";
import { ScreenName } from "@/stack/screenName";
import { userStore } from "@/store/userStore";

const Screen = () => {
	const navigation = useNavigation(ScreenName.Mine);
	const uid = useStore(userStore, (s) => s.id);
	const { t } = useTranslation();
	const mineViewRef = useRef<MineViewRef>(null);
	const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

	const { isRefreshing, refresh } = useRefresh(async () => {
		await mineViewRef.current?.refresh();
	});

	useScrollToTop(scrollViewRef);

	return (
		<RNScreensSafeAreaView
			edges={{
				bottom: true,
			}}
			style={{
				flex: 1,
			}}
		>
			<ScrollView
				ref={scrollViewRef}
				refreshControl={
					uid ? (
						<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />
					) : undefined
				}
				showsHorizontalScrollIndicator={false}
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{
					flexGrow: 1,
				}}
			>
				<Header
					title={uid ? t("tabs.mine.title") : ""}
					headerTransparent
					headerRight={() => {
						return (
							<HeaderButton
								accessibilityLabel={t("settings.title")}
								onPress={() => {
									navigation.navigate(ScreenName.Settings);
								}}
							>
								<Icon as={IconSettings} size={20} />
							</HeaderButton>
						);
					}}
				/>
				{uid ? <MineResolver ref={mineViewRef} uid={uid} /> : <SignInPrompt />}
			</ScrollView>
		</RNScreensSafeAreaView>
	);
};

export default Screen;
