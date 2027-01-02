import { LegendList } from "@legendapp/list/react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import dayjs from "dayjs";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Pressable } from "@/components/pressable";
import { Text } from "@/components/ui/text";
import { getViewedPosts } from "@/lib/userData/viewedPosts";
import { ScreenName } from "@/stack/screenName";

export const RecentViewedPosts = () => {
	const navigation = useNavigation();
	const { t } = useTranslation();
	const [recentViewedPosts, setRecentViewedPosts] = useState(getViewedPosts);

	useFocusEffect(
		useCallback(() => {
			setRecentViewedPosts(getViewedPosts());
		}, []),
	);

	if (!recentViewedPosts?.length) {
		return null;
	}

	const formatViewedAt = (value: number) => {
		const viewedAt = dayjs(value);
		const diffDays = dayjs()
			.startOf("day")
			.diff(viewedAt.startOf("day"), "day");
		const time = viewedAt.format("HH:mm");

		if (diffDays <= 0) {
			return time;
		}

		if (diffDays === 1) {
			return t("mine.recentViewedPosts.time.yesterday", {
				time,
			});
		}

		if (diffDays < 7) {
			return t("mine.recentViewedPosts.time.daysAgo", {
				count: diffDays,
			});
		}

		return viewedAt.format("YYYY/M/D");
	};

	return (
		<View className="mt-4 gap-3">
			<View className="flex-row items-center justify-between px-1">
				<Text className="text-base">{t("mine.recentViewedPosts.title")}</Text>
			</View>
			<LegendList
				style={{
					marginHorizontal: -16,
				}}
				contentContainerStyle={{
					paddingHorizontal: 20,
				}}
				data={recentViewedPosts}
				horizontal
				recycleItems
				renderItem={({ item: post }) => {
					return (
						<Pressable
							className="w-72 rounded-xl border border-border bg-card p-4"
							onPress={() => {
								navigation.navigate(ScreenName.Post, {
									id: post.id,
								});
							}}
						>
							<View className="gap-3">
								<View className="flex-row items-center gap-2">
									<View className="rounded-full bg-muted px-2.5 py-1">
										<Text className="text-xs text-muted-foreground">
											{formatViewedAt(post.viewedAt)}
										</Text>
									</View>
								</View>
								<Text className="text-base" numberOfLines={1}>
									{post.title}
								</Text>
								<Text
									className="text-sm text-muted-foreground"
									numberOfLines={1}
								>
									{post.excerpt}
								</Text>
							</View>
						</Pressable>
					);
				}}
				keyExtractor={(post) => post.id.toString()}
				ItemSeparatorComponent={() => {
					return <View style={{ width: 12 }} />;
				}}
				estimatedItemSize={288}
				showsHorizontalScrollIndicator={false}
			/>
		</View>
	);
};
