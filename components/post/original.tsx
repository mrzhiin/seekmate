import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime.js";
import { produce } from "immer";
import { useContext, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useStore } from "zustand";
import { Text } from "@/components/ui/text";
import {
	type usePostOriginalQuery,
	usePostOriginalQueryKey,
} from "@/hooks/services/usePostOriginalQuery";
import type { PostPageData } from "@/lib/parser";
import { queryClient } from "@/lib/query";
import { toast } from "@/lib/toast";
import { WebServiceContext } from "@/state/web";
import {
	createAppreciatScript,
	createCollectionScript,
	createUpvoteScript,
} from "@/state/web/scripts";
import { userStore } from "@/store/userStore";
import { Avatar } from "../avatar";
import { ContentView } from "./contentView";
import { InteractionButton } from "./interactionButton";

dayjs.extend(relativeTime);

type PostOriginalData = ReturnType<typeof usePostOriginalQuery>["data"];

export const Original = ({
	data,
	postId,
	onAvatarPress,
}: {
	postId: number;
	data: PostPageData;
	onAvatarPress?: () => void;
}) => {
	const { t } = useTranslation();
	const [dateDisplay, timeDisplay, relativeDisplay] = useMemo(() => {
		const createdAt = data?.createdAt;

		if (createdAt) {
			const d = dayjs(createdAt);
			return [d.format("YYYY-MM-DD"), d.format("HH:mm"), d.fromNow()];
		}

		return [];
	}, [data?.createdAt]);

	return (
		<View className="gap-3.5 pb-5 pt-4">
			<Text
				accessibilityRole="header"
				className="px-4 text-[21px] font-bold leading-[29px]"
				selectable
			>
				{data.title}
			</Text>
			<View className="flex-row items-center gap-2.5 px-4">
				<Avatar
					uid={data.author.uid}
					size={40}
					showRank
					enableMenu={false}
					onPress={onAvatarPress}
				/>
				<View className="flex-1 gap-0.5">
					<View className="flex-row items-center gap-1.5">
						<Text
							className="shrink text-[15px] leading-5 font-semibold text-foreground"
							numberOfLines={1}
						>
							{data.author.name}
						</Text>
						<View className="rounded-full bg-accent px-2 py-0.5">
							<Text className="text-[11px] leading-4 font-medium text-accent-foreground">
								{t("post.original.poster")}
							</Text>
						</View>
					</View>
					{dateDisplay && (
						<Text
							className="text-xs leading-[18px] font-normal text-muted-foreground"
							numberOfLines={1}
						>
							{dateDisplay} {timeDisplay} · {relativeDisplay}
						</Text>
					)}
				</View>
			</View>
			<View className="px-4">
				{data.contentMarkdown && (
					<ContentView markdown={data.contentMarkdown} size="lg" />
				)}
			</View>
			<Interactions postId={postId} data={data} />
		</View>
	);
};

const Interactions = ({
	data,
	postId,
}: {
	postId: number;
	data: PostPageData;
}) => {
	const { t } = useTranslation();
	const [pendingFavoritePostId, setPendingFavoritePostId] = useState<
		number | null
	>(null);
	const [pendingUpvotePostId, setPendingUpvotePostId] = useState<number | null>(
		null,
	);
	const [pendingAppreciatePostId, setPendingAppreciatePostId] = useState<
		number | null
	>(null);
	const webServiceContext = useContext(WebServiceContext);
	const userId = useStore(userStore, (s) => s.id);
	const postOriginalQueryKey = usePostOriginalQueryKey({
		postId,
	});

	const isUpvotedPending = pendingUpvotePostId === postId;
	const isAppreciatedPending = pendingAppreciatePostId === postId;
	const isFavoritedPending = pendingFavoritePostId === postId;

	const updatePostOriginalQuery = (
		targetQueryKey: typeof postOriginalQueryKey,
		updater: (draftState: NonNullable<PostOriginalData>) => void,
	) => {
		queryClient.setQueryData<PostOriginalData>(targetQueryKey, (prev) => {
			if (!prev) {
				return prev;
			}

			return produce(prev, updater);
		});
	};

	const handleUpvote = async () => {
		const commentId = data.commentId;

		if (
			userId == null ||
			commentId == null ||
			data.interactions.isUpvoted ||
			isUpvotedPending
		) {
			return;
		}

		const targetQueryKey = postOriginalQueryKey;
		const targetPostId = postId;

		updatePostOriginalQuery(targetQueryKey, (draftState) => {
			if (draftState.interactions.isUpvoted) {
				return;
			}

			draftState.interactions.isUpvoted = true;
			draftState.interactions.upvoteCount += 1;
		});
		setPendingUpvotePostId(targetPostId);

		try {
			await webServiceContext.run(
				createUpvoteScript({ commentId, action: "add" }),
			);
		} catch {
			updatePostOriginalQuery(targetQueryKey, (draftState) => {
				if (!draftState.interactions.isUpvoted) {
					return;
				}

				draftState.interactions.isUpvoted = false;
				draftState.interactions.upvoteCount = Math.max(
					0,
					draftState.interactions.upvoteCount - 1,
				);
			});
			toast.error(t("post.interaction.failed"));
		} finally {
			setPendingUpvotePostId((prev) => (prev === targetPostId ? null : prev));
		}
	};

	const handleAppreciate = async () => {
		const commentId = data.commentId;

		if (
			userId == null ||
			commentId == null ||
			data.interactions.isAppreciated ||
			isAppreciatedPending
		) {
			return;
		}

		const targetQueryKey = postOriginalQueryKey;
		const targetPostId = postId;

		updatePostOriginalQuery(targetQueryKey, (draftState) => {
			if (draftState.interactions.isAppreciated) {
				return;
			}

			draftState.interactions.isAppreciated = true;
			draftState.interactions.appreciationCount += 1;
		});
		setPendingAppreciatePostId(targetPostId);

		try {
			await webServiceContext.run(
				createAppreciatScript({ commentId, action: "add" }),
			);
		} catch {
			updatePostOriginalQuery(targetQueryKey, (draftState) => {
				if (!draftState.interactions.isAppreciated) {
					return;
				}

				draftState.interactions.isAppreciated = false;
				draftState.interactions.appreciationCount = Math.max(
					0,
					draftState.interactions.appreciationCount - 1,
				);
			});
			toast.error(t("post.interaction.failed"));
		} finally {
			setPendingAppreciatePostId((prev) =>
				prev === targetPostId ? null : prev,
			);
		}
	};

	const handleFavorite = async () => {
		if (userId == null || isFavoritedPending) {
			return;
		}

		const targetQueryKey = postOriginalQueryKey;
		const targetPostId = postId;
		const nextFavorited = !data.interactions.isFavorited;

		updatePostOriginalQuery(targetQueryKey, (draftState) => {
			if (draftState.interactions.isFavorited === nextFavorited) {
				return;
			}

			draftState.interactions.isFavorited = nextFavorited;
			draftState.interactions.favoriteCount = Math.max(
				0,
				draftState.interactions.favoriteCount + (nextFavorited ? 1 : -1),
			);
		});
		setPendingFavoritePostId(targetPostId);

		try {
			await webServiceContext.run(
				createCollectionScript({
					postId: targetPostId,
					action: nextFavorited ? "add" : "remove",
				}),
			);
		} catch {
			updatePostOriginalQuery(targetQueryKey, (draftState) => {
				if (draftState.interactions.isFavorited !== nextFavorited) {
					return;
				}

				draftState.interactions.isFavorited = !nextFavorited;
				draftState.interactions.favoriteCount = Math.max(
					0,
					draftState.interactions.favoriteCount + (nextFavorited ? -1 : 1),
				);
			});
			toast.error(t("post.interaction.failed"));
		} finally {
			setPendingFavoritePostId((prev) => (prev === targetPostId ? null : prev));
		}
	};

	return (
		<View className="flex-row items-center gap-2.5 px-4 pt-1">
			<InteractionButton
				resetKey={postId}
				icon={data.interactions.isUpvoted ? "thumb-up" : "thumb-up-outline"}
				count={data.interactions.upvoteCount}
				active={data.interactions.isUpvoted}
				pending={isUpvotedPending}
				tone="primary"
				interactive={userId != null && data.commentId != null}
				size="md"
				fullWidth
				onPress={() => {
					void handleUpvote();
				}}
			/>
			<InteractionButton
				resetKey={postId}
				icon={
					data.interactions.isAppreciated
						? "food-drumstick"
						: "food-drumstick-outline"
				}
				count={data.interactions.appreciationCount}
				active={data.interactions.isAppreciated}
				pending={isAppreciatedPending}
				tone="amber"
				interactive={userId != null && data.commentId != null}
				size="md"
				fullWidth
				onPress={() => {
					void handleAppreciate();
				}}
			/>
			<InteractionButton
				resetKey={postId}
				icon={data.interactions.isFavorited ? "bookmark" : "bookmark-outline"}
				count={data.interactions.favoriteCount}
				active={data.interactions.isFavorited}
				pending={isFavoritedPending}
				tone="primary"
				interactive={userId != null}
				toggleable
				size="md"
				fullWidth
				onPress={() => {
					void handleFavorite();
				}}
			/>
		</View>
	);
};
