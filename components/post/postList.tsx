import { LegendList, type LegendListRef } from "@legendapp/list/react-native";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import type { observable } from "@legendapp/state";
import { Memo, observer, useObservable } from "@legendapp/state/react";
import { useNavigation, useScrollToTop } from "@react-navigation/native";
import type { Post } from "@seekmate/native";
import IconChartBar from "@tabler/icons-react-native/IconChartBar";
import IconExternalLink from "@tabler/icons-react-native/IconExternalLink";
import IconLock from "@tabler/icons-react-native/IconLock";
import IconMessageCircle from "@tabler/icons-react-native/IconMessageCircle";
import IconPin from "@tabler/icons-react-native/IconPin";
import IconSparkleFilled from "@tabler/icons-react-native/IconSparkleFilled";
import { useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime.js";
import * as Linking from "expo-linking";
import {
	type ComponentProps,
	memo,
	type Ref,
	useCallback,
	useEffect,
	useImperativeHandle,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";
import type { ScrollHandlerProcessed } from "react-native-reanimated";
import { CategoryIcons } from "@/components/icon/CategoryIcon";
import { Pressable } from "@/components/pressable";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useInfinitePostsQuery } from "@/hooks/services/useInfinitePostsQuery";
import { useRefresh } from "@/hooks/useRefresh";
import { config } from "@/lib/config";
import { ScreenName } from "@/stack/screenName";
import { Avatar, AvatarMenu } from "../avatar";
import { ErrorFallback } from "../errorFallback";
import { Spinner } from "../spinner";
import { TrueSheetMenu } from "../trueSheet";
import { formatCompactCount } from "./format";
import { UserItem } from "./userItem";

dayjs.extend(relativeTime);

type PostListQuery = Pick<
	ReturnType<typeof useInfinitePostsQuery>,
	| "data"
	| "fetchNextPage"
	| "hasNextPage"
	| "isFetchingNextPage"
	| "refetch"
	| "isLoading"
	| "isLoadingError"
> & {
	queryKey: readonly unknown[];
};

const TABULAR_NUMS_STYLE = { fontVariant: ["tabular-nums"] as const };

const PostItem = memo(
	observer(
		({
			item$,
			onPressPost,
			onLongPressPost,
			onPressAvatar,
		}: {
			item$: ReturnType<typeof observable<Post>>;
			onPressPost: (id: number) => void;
			onLongPressPost: (id: number) => void;
			onPressAvatar: (uid: number) => void;
		}) => {
			const post = item$.get();

			const handlePress = useCallback(() => {
				onPressPost(post.id);
			}, [onPressPost, post.id]);

			const handleLongPress = useCallback(() => {
				onLongPressPost(post.id);
			}, [onLongPressPost, post.id]);

			const handleAvatarPress = useCallback(() => {
				if (post.author.uid) {
					onPressAvatar(post.author.uid);
				}
			}, [onPressAvatar, post.author.uid]);

			return (
				<Pressable
					onPress={handlePress}
					onLongPress={handleLongPress}
					className="flex-row items-start gap-3 px-4 py-3.5"
				>
					<View className="pt-0.5">
						<Avatar
							size={40}
							uid={post.author.uid}
							showRank
							enableMenu={false}
							onPress={handleAvatarPress}
						/>
					</View>
					<View className="flex-1 gap-1.5">
						<View className="flex-row items-center gap-2">
							<Text
								className="flex-1 text-[13px] leading-[18px] font-medium text-muted-foreground"
								numberOfLines={1}
							>
								{post.author.name}
							</Text>
							<View className="flex-row items-center gap-1.5">
								{post.isAward ? (
									<View className="h-5 w-5 items-center justify-center rounded-full bg-amber-500/15">
										<Icon
											as={IconSparkleFilled}
											size={12}
											className="text-amber-500"
										/>
									</View>
								) : null}
								{post.isPinned ? (
									<View className="h-5 w-5 items-center justify-center rounded-full bg-sky-500/15">
										<Icon as={IconPin} size={12} className="text-sky-500" />
									</View>
								) : null}
								<View className="flex-row items-center gap-1 rounded-full bg-secondary px-2 py-0.5">
									<CategoryIcons
										slug={post.category.slug}
										size={11}
										className="text-secondary-foreground dark:text-muted-foreground"
									/>
									<Text className="text-[11px] leading-4 font-medium text-secondary-foreground dark:text-muted-foreground">
										{post.category.nameZh}
									</Text>
								</View>
							</View>
						</View>
						<View className="flex-row items-start gap-1.5">
							{post.isLocked ? (
								<View className="mt-1">
									<Icon
										as={IconLock}
										size={14}
										className="text-rose-500 dark:text-rose-400"
									/>
								</View>
							) : null}
							<Text
								className="flex-1 text-[15px] leading-5.5 font-semibold text-foreground"
								numberOfLines={2}
							>
								{post.title}
							</Text>
						</View>
						<View className="mt-1 flex-row items-center justify-between gap-3">
							<View className="flex-row items-center gap-2">
								<View className="min-w-12 flex-row items-center gap-1">
									<Icon
										as={IconMessageCircle}
										size={13}
										className="text-muted-foreground opacity-80"
									/>
									<Text
										className="text-xs leading-4 font-normal text-muted-foreground"
										style={TABULAR_NUMS_STYLE}
									>
										{formatCompactCount(post.commentsCount)}
									</Text>
								</View>
								<View className="flex-row items-center gap-1">
									<Icon
										as={IconChartBar}
										size={13}
										className="text-muted-foreground opacity-80"
									/>
									<Text
										className="text-xs leading-4 font-normal text-muted-foreground"
										style={TABULAR_NUMS_STYLE}
									>
										{formatCompactCount(post.views)}
									</Text>
								</View>
							</View>
							<Text
								className="shrink text-xs leading-4 font-normal text-muted-foreground"
								numberOfLines={1}
							>
								{dayjs(post.lastCommentTime).fromNow()}
							</Text>
						</View>
					</View>
				</Pressable>
			);
		},
	),
);

const LIST_STYLE = { flex: 1 } as const;
const ALWAYS_RENDER_TOP = { top: 12 } as const;
const SCROLL_TO_TOP_JUMP_THRESHOLD = 900;
const SCROLL_TO_TOP_PRE_OFFSET = 640;
const postKeyExtractor = (item: Post) => item.id.toString();

export type PostListScrollHandler = ScrollHandlerProcessed<
	Record<string, unknown>
>;

export type PostListRef = {
	getScrollOffset: () => number;
	scrollToTop: () => void;
	refresh: () => void;
};

export const PostList = ({
	ref,
	sortBy = "postTime",
	category,
	contentTopInset = 0,
	onScroll,
}: {
	ref?: Ref<PostListRef>;
	sortBy?: "replyTime" | "postTime";
	category?: string;
	contentTopInset?: number;
	onScroll?: PostListScrollHandler;
}) => {
	const query = useInfinitePostsQuery({
		sortBy,
		category,
	});

	return (
		<PostListView
			ref={ref}
			query={query}
			contentTopInset={contentTopInset}
			onScroll={onScroll}
		/>
	);
};

export const PostListView = ({
	ref,
	query,
	contentTopInset = 0,
	onScroll,
}: {
	ref?: Ref<PostListRef>;
	query: PostListQuery;
	contentTopInset?: number;
	onScroll?: PostListScrollHandler;
}) => {
	const listRef = useRef<LegendListRef | null>(null);
	const postsById$ = useObservable<Record<number, Post>>({});
	const [currentPostId, setCurrentPostId] = useState<number | null>(null);
	const [currentAvatarUid, setCurrentAvatarUid] = useState<
		number | undefined
	>();
	const navigation = useNavigation();
	const trueSheetMenuRef = useRef<TrueSheetMenu>(null);
	const avatarMenuRef = useRef<TrueSheetMenu>(null);
	const { t } = useTranslation();
	const queryClient = useQueryClient();

	const {
		data,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
		refetch,
		isLoading,
		isLoadingError,
		queryKey,
	} = query;

	const refreshFirstPage = useCallback(async () => {
		queryClient.setQueryData<typeof data>(queryKey, (oldData) => {
			if (!oldData) {
				return oldData;
			}

			return {
				...oldData,
				pages: oldData.pages.slice(0, 1),
				pageParams: oldData.pageParams.slice(0, 1),
			};
		});

		await refetch();
	}, [queryClient, queryKey, refetch]);

	const { isRefreshing, refresh } = useRefresh(refreshFirstPage);

	useScrollToTop(listRef);

	useImperativeHandle(
		ref,
		() => ({
			getScrollOffset: () => listRef.current?.getState().scroll ?? 0,
			scrollToTop: () => {
				const list = listRef.current;
				if (!list) {
					return;
				}

				const currentOffset = list.getState().scroll ?? 0;
				list.cancelScroll();

				if (currentOffset > SCROLL_TO_TOP_JUMP_THRESHOLD) {
					list.scrollToOffset({
						offset: SCROLL_TO_TOP_PRE_OFFSET,
						animated: false,
					});
					requestAnimationFrame(() => {
						listRef.current?.scrollToOffset({ offset: 0, animated: true });
					});
				} else {
					list.scrollToOffset({ offset: 0, animated: true });
				}
			},
			refresh: () => {
				if (!isRefreshing) {
					void refresh();
				}
			},
		}),
		[isRefreshing, refresh],
	);

	const posts = useMemo(() => {
		const _posts = data?.pages.flatMap((x) => x.posts);

		if (_posts) {
			const postsMap = new Map(_posts.map((x) => [x.id, x]));
			return Array.from(postsMap.values());
		} else {
			return [];
		}
	}, [data?.pages]);

	const Separator = useCallback(
		() => <View className="ml-17 h-px bg-border opacity-50" />,
		[],
	);

	const handlePressPost = useCallback(
		(id: number) => {
			navigation.navigate(ScreenName.Post, {
				id,
			});
		},
		[navigation],
	);

	const handleLongPressPost = useCallback((id: number) => {
		setCurrentPostId(id);
		trueSheetMenuRef.current?.present();
	}, []);

	const handlePressAvatar = useCallback((uid: number) => {
		setCurrentAvatarUid(uid);
		avatarMenuRef.current?.present();
	}, []);

	const renderItem = useCallback(
		({ item }: { item: Post; index: number }) => {
			const item$ = postsById$[item.id];

			if (item$.peek()) {
				return (
					<PostItem
						item$={item$}
						onPressPost={handlePressPost}
						onLongPressPost={handleLongPressPost}
						onPressAvatar={handlePressAvatar}
					/>
				);
			} else {
				return null;
			}
		},
		[postsById$, handlePressPost, handleLongPressPost, handlePressAvatar],
	);

	useEffect(() => {
		postsById$.set(Object.fromEntries(posts.map((post) => [post.id, post])));
	}, [posts, postsById$]);

	const contentContainerStyle = useMemo(
		() => (contentTopInset ? { paddingTop: contentTopInset } : undefined),
		[contentTopInset],
	);

	const handleEndReached = useCallback(() => {
		if (hasNextPage && !isFetchingNextPage) {
			fetchNextPage();
		}
	}, [fetchNextPage, hasNextPage, isFetchingNextPage]);

	const refreshControl = useMemo(
		() => (
			<RefreshControl
				refreshing={isRefreshing}
				onRefresh={refresh}
				progressViewOffset={contentTopInset}
			/>
		),
		[contentTopInset, isRefreshing, refresh],
	);

	if (isLoading) {
		return (
			<View className="flex-1 justify-center items-center">
				<Spinner />
			</View>
		);
	}

	if (isLoadingError) {
		return (
			<View
				className="flex-1"
				style={contentTopInset ? { paddingTop: contentTopInset } : undefined}
			>
				<ErrorFallback onReset={refetch} />
			</View>
		);
	}

	const listProps = {
		ref: listRef,
		style: LIST_STYLE,
		contentContainerStyle,
		data: posts,
		renderItem,
		keyExtractor: postKeyExtractor,
		recycleItems: true,
		showsHorizontalScrollIndicator: false,
		showsVerticalScrollIndicator: false,
		refreshControl,
		onEndReached: handleEndReached,
		ItemSeparatorComponent: Separator,
		estimatedItemSize: 112,
		drawDistance: 200,
		alwaysRender: ALWAYS_RENDER_TOP,
	};

	return (
		<>
			{onScroll ? (
				<AnimatedLegendList
					{...listProps}
					onScroll={
						onScroll as unknown as ComponentProps<
							typeof AnimatedLegendList
						>["onScroll"]
					}
					scrollEventThrottle={16}
				/>
			) : (
				<LegendList {...listProps} />
			)}
			<TrueSheetMenu
				ref={trueSheetMenuRef}
				menus={[
					{
						key: "open",
						icon: IconExternalLink,
						label: t("post.menu.openInBrowser"),
						onPress: () => {
							if (currentPostId) {
								const url = new URL(
									`post-${currentPostId}-1`,
									config.apiBaseUrl,
								);
								Linking.openURL(url.toString());
							}
						},
					},
				]}
			>
				<Memo>
					{() => {
						if (currentPostId) {
							const uid = postsById$[currentPostId].author.uid.get();
							return <UserItem uid={uid} />;
						} else {
							return null;
						}
					}}
				</Memo>
			</TrueSheetMenu>
			<AvatarMenu ref={avatarMenuRef} uid={currentAvatarUid} />
		</>
	);
};
