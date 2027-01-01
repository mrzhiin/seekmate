import { useNavigation, useRoute } from "@react-navigation/native";
import { useLayoutEffect } from "react";
import { PostList } from "@/components/post/postList";
import { useCategoriesQuery } from "@/hooks/services/useCategoriesQuery";
import { ScreenName } from "@/stack/screenName";

export type Params = {
	category: string;
};

const Screen = () => {
	const { category } = useRoute(ScreenName.Posts).params;
	const navigation = useNavigation(ScreenName.Posts);
	const { data } = useCategoriesQuery();

	useLayoutEffect(() => {
		const c = data?.find((x) => x.slug === category);

		navigation.setOptions({
			title: c?.nameZh || category,
		});
	}, [navigation, category, data]);

	if (!category) {
		return null;
	}

	return <PostList category={category} />;
};

export default Screen;
