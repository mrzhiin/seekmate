import { batch, type Observable } from "@legendapp/state";
import { observer, useValue } from "@legendapp/state/react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime.js";
import { useContext, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useStore } from "zustand";
import { Pressable } from "@/components/pressable";
import { Text } from "@/components/ui/text";
import type { Comment as CommentType } from "@/lib/parser";
import { toast } from "@/lib/toast";
import { WebServiceContext } from "@/state/web";
import { createAppreciatScript, createUpvoteScript } from "@/state/web/scripts";
import { userStore } from "@/store/userStore";
import { Avatar } from "../avatar";
import { MaterialDesignIcons } from "../ui/materialDesignIcons";
import { ContentView } from "./contentView";
import { InteractionButton } from "./interactionButton";

dayjs.extend(relativeTime);

export const Comment = observer(
	(props: {
		item$: Observable<CommentType>;
		posterUserId?: number;
		onReply?: () => void;
		onAvatarPress?: (uid: number) => void;
	}) => {
		const { t } = useTranslation();
		const item$ = props.item$;
		const webServiceContext = useContext(WebServiceContext);
		const userId = useStore(userStore, (s) => s.id);
		const [pendingUpvoteId, setPendingUpvoteId] = useState<number | null>(null);
		const [pendingAppreciateId, setPendingAppreciateId] = useState<
			number | null
		>(null);

		const createdAt = useValue(item$.createdAt);
		const floor = useValue(item$.floor);
		const authorName = useValue(item$.author.name);
		const authorUid = useValue(item$.author.uid);
		const contentMarkdown = useValue(item$.contentMarkdown);
		const isPoster = useValue(item$.isPoster);
		const commentId = useValue(item$.id);
		const isUpvoted = useValue(item$.interactions.isUpvoted);
		const upvoteCount = useValue(item$.interactions.upvoteCount);
		const isAppreciated = useValue(item$.interactions.isAppreciated);
		const appreciationCount = useValue(item$.interactions.appreciationCount);

		const isUpvotedPending = commentId != null && pendingUpvoteId === commentId;
		const isAppreciatedPending =
			commentId != null && pendingAppreciateId === commentId;
		const canInteract = userId != null && commentId != null;

		const [dateDisplay, timeDisplay, relativeDisplay] = useMemo(() => {
			const day = dayjs(createdAt);
			return [day.format("YYYY-MM-DD"), day.format("HH:mm"), day.fromNow()];
		}, [createdAt]);

		const handleUpvote = async () => {
			if (
				userId == null ||
				commentId == null ||
				isUpvoted ||
				isUpvotedPending
			) {
				return;
			}

			const targetItem$ = item$;
			const targetCommentId = commentId;

			if (targetItem$.interactions.isUpvoted.peek()) {
				return;
			}

			// 乐观更新，消除点击后等待接口返回的延迟感。
			batch(() => {
				targetItem$.interactions.isUpvoted.set(true);
				targetItem$.interactions.upvoteCount.set(
					targetItem$.interactions.upvoteCount.peek() + 1,
				);
			});
			setPendingUpvoteId(targetCommentId);

			try {
				await webServiceContext.run(
					createUpvoteScript({
						commentId: targetCommentId,
						action: "add",
					}),
				);
			} catch {
				if (targetItem$.id.peek() === targetCommentId) {
					batch(() => {
						if (!targetItem$.interactions.isUpvoted.peek()) {
							return;
						}

						targetItem$.interactions.isUpvoted.set(false);
						targetItem$.interactions.upvoteCount.set(
							Math.max(0, targetItem$.interactions.upvoteCount.peek() - 1),
						);
					});
				}
				toast.error(t("post.interaction.failed"));
			} finally {
				setPendingUpvoteId((prev) => (prev === targetCommentId ? null : prev));
			}
		};

		const handleAppreciate = async () => {
			if (
				userId == null ||
				commentId == null ||
				isAppreciated ||
				isAppreciatedPending
			) {
				return;
			}

			const targetItem$ = item$;
			const targetCommentId = commentId;

			if (targetItem$.interactions.isAppreciated.peek()) {
				return;
			}

			// 乐观更新，失败时精准回滚到原评论项。
			batch(() => {
				targetItem$.interactions.isAppreciated.set(true);
				targetItem$.interactions.appreciationCount.set(
					targetItem$.interactions.appreciationCount.peek() + 1,
				);
			});
			setPendingAppreciateId(targetCommentId);

			try {
				await webServiceContext.run(
					createAppreciatScript({
						commentId: targetCommentId,
						action: "add",
					}),
				);
			} catch {
				if (targetItem$.id.peek() === targetCommentId) {
					batch(() => {
						if (!targetItem$.interactions.isAppreciated.peek()) {
							return;
						}

						targetItem$.interactions.isAppreciated.set(false);
						targetItem$.interactions.appreciationCount.set(
							Math.max(
								0,
								targetItem$.interactions.appreciationCount.peek() - 1,
							),
						);
					});
				}
				toast.error(t("post.interaction.failed"));
			} finally {
				setPendingAppreciateId((prev) =>
					prev === targetCommentId ? null : prev,
				);
			}
		};

		return (
			<View className="gap-2.5 px-4 py-4">
				<View className="flex-row items-center gap-2.5">
					<Avatar
						uid={authorUid}
						size={40}
						showRank
						enableMenu={false}
						onPress={() => {
							if (authorUid != null) {
								props.onAvatarPress?.(authorUid);
							}
						}}
					/>
					<View className="flex-1 gap-0.5">
						<View className="flex-row items-center gap-1.5">
							<Text
								className="shrink text-[15px] leading-5 font-semibold text-foreground"
								numberOfLines={1}
							>
								{authorName}
							</Text>
							{isPoster && (
								<View className="rounded-full bg-accent px-2 py-0.5">
									<Text className="text-[11px] leading-4 font-medium text-accent-foreground">
										{t("post.original.poster")}
									</Text>
								</View>
							)}
						</View>
						<Text
							className="text-xs leading-[18px] font-normal text-muted-foreground"
							numberOfLines={1}
						>
							{dateDisplay} {timeDisplay} · {relativeDisplay}
						</Text>
					</View>
					<View className="self-start rounded-full bg-secondary/70 px-2 py-0.5">
						<Text
							className="text-[11px] leading-4 font-medium text-muted-foreground"
							style={{ fontVariant: ["tabular-nums"] }}
						>
							#{floor}
						</Text>
					</View>
				</View>
				<ContentView markdown={contentMarkdown} />
				<View className="mt-0.5 flex-row items-center justify-between gap-2">
					<View className="flex-row items-center gap-2">
						<InteractionButton
							resetKey={commentId}
							icon={isUpvoted ? "thumb-up" : "thumb-up-outline"}
							count={upvoteCount}
							active={isUpvoted}
							pending={isUpvotedPending}
							tone="primary"
							interactive={canInteract}
							onPress={() => {
								void handleUpvote();
							}}
						/>
						<InteractionButton
							resetKey={commentId}
							icon={isAppreciated ? "food-drumstick" : "food-drumstick-outline"}
							count={appreciationCount}
							active={isAppreciated}
							pending={isAppreciatedPending}
							tone="amber"
							interactive={canInteract}
							onPress={() => {
								void handleAppreciate();
							}}
						/>
					</View>
					{userId ? (
						<View className="overflow-hidden rounded-full bg-secondary">
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={t("post.actions.reply")}
								hitSlop={6}
								className="h-8 flex-row items-center gap-1.5 px-3"
								onPress={() => {
									props.onReply?.();
								}}
							>
								<MaterialDesignIcons
									name="chat-outline"
									size={15}
									className="text-secondary-foreground dark:text-muted-foreground"
								/>
								<Text className="text-xs leading-4 font-medium text-secondary-foreground dark:text-muted-foreground">
									{t("post.actions.reply")}
								</Text>
							</Pressable>
						</View>
					) : null}
				</View>
			</View>
		);
	},
);
