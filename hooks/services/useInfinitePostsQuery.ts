import { getPosts, type PageData, searchPosts } from "@seekmate/native";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useUserId } from "@/hooks/useSession";

export const useInfinitePostsQuery = ({
	sortBy = "postTime",
	category,
}: {
	sortBy?: "replyTime" | "postTime";
	category?: string;
}) => {
	const userId = useUserId();
	const queryKey = ["posts", "infinite", userId, sortBy, category] as const;

	const result = useInfiniteQuery({
		queryKey,
		queryFn: ({ pageParam, signal }): Promise<PageData> =>
			getPosts(
				{ currentPage: pageParam.currentPage, sortBy, category },
				signal,
			),
		initialPageParam: { currentPage: 1 },
		getNextPageParam: (lastPage, _, lastPageParam) => {
			if (lastPage.pagination.hasNext) {
				return { currentPage: lastPageParam.currentPage + 1 };
			}
			return undefined;
		},
	});

	return {
		...result,
		queryKey,
	};
};

export const useSearchInfinitePostsQuery = ({
	keyword,
}: {
	keyword?: string;
}) => {
	const userId = useUserId();
	const queryKey = ["search", keyword, userId] as const;
	const result = useInfiniteQuery({
		enabled: Boolean(keyword),
		retry: false,
		queryKey,
		queryFn: ({ pageParam, signal }) =>
			searchPosts(keyword ?? "", pageParam.currentPage, signal),
		initialPageParam: { currentPage: 1 },
		getNextPageParam: (lastPage, _, lastPageParam) => {
			if (lastPage.pagination.hasNext) {
				return { currentPage: lastPageParam.currentPage + 1 };
			}
			return undefined;
		},
	});

	return {
		...result,
		queryKey,
	};
};
