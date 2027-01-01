import type { MaterialTopTabScreenProps } from "@react-navigation/material-top-tabs";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef } from "react";
import {
	useAnimatedScrollHandler,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useHomeHeader } from "@/components/app/home/homeHeaderContext";
import { PostList, type PostListRef } from "@/components/post/postList";

export type HomeTabParams = Record<string, { category?: string } | undefined>;
type CategoryPostsScreenProps = MaterialTopTabScreenProps<HomeTabParams>;

const HEADER_SNAP_DURATION = 180;
const SCROLL_BLUR_DISTANCE = 24;

const useHomePostListProps = () => {
	const {
		headerHeight,
		headerHeightSV,
		headerTranslateY,
		scrollProgress,
		isProgrammaticScrolling,
		registerActiveList,
		unregisterActiveList,
	} = useHomeHeader();
	const isFocused = useIsFocused();
	const listRef = useRef<PostListRef | null>(null);
	const isFocusedSV = useSharedValue(isFocused);
	const prevScrollY = useSharedValue(0);

	useEffect(() => {
		isFocusedSV.value = isFocused;
		if (isFocused) {
			registerActiveList(listRef);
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
				unregisterActiveList(listRef);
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
		contentTopInset: headerHeight,
		onScroll: scrollHandler,
	};
};

export const NewPostsScreen = () => {
	const listProps = useHomePostListProps();

	return <PostList {...listProps} />;
};

export const PostsSortByReplyTime = () => {
	const listProps = useHomePostListProps();

	return <PostList sortBy="replyTime" {...listProps} />;
};

export const CategoryPostsScreen = ({ route }: CategoryPostsScreenProps) => {
	const category = route.params?.category;
	const listProps = useHomePostListProps();

	if (!category) {
		return null;
	}

	return <PostList category={category} {...listProps} />;
};
