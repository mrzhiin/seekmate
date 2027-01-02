import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useLayoutEffect } from "react";
import { View } from "react-native";
import { ErrorFallback } from "@/components/errorFallback";
import { PostView } from "@/components/post/postView";
import { Spinner } from "@/components/spinner";
import { usePostOriginalQuery } from "@/hooks/services/usePostOriginalQuery";
import {
	toViewedPostExcerpt,
	upsertViewedPost,
} from "@/lib/userData/viewedPosts";
import { ScreenName } from "@/stack/screenName";

export type Params = {
	id: number;
};

const Screen = () => {
	const { id } = useRoute(ScreenName.Post).params;
	const navigation = useNavigation(ScreenName.Post);
	const {
		data: postData,
		isLoading,
		isLoadingError,
		refetch,
	} = usePostOriginalQuery({
		postId: id,
	});

	useLayoutEffect(() => {
		navigation.setOptions({
			title: "",
		});
	}, [navigation]);

	useEffect(() => {
		if (!postData) {
			return;
		}

		upsertViewedPost({
			id: postData.id,
			title: postData.title,
			excerpt: toViewedPostExcerpt(postData.contentMarkdown),
		});
	}, [postData]);

	if (isLoading) {
		return (
			<View className="flex-1 justify-center items-center">
				<Spinner />
			</View>
		);
	}

	if (isLoadingError) {
		return <ErrorFallback onReset={refetch} />;
	}

	if (postData) {
		return <PostView key={id} postData={postData} id={id} />;
	}
};

export default Screen;
