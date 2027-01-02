import { getPost, type PostPageData } from "@seekmate/native";
import {
	type InfiniteData,
	type QueryClient,
	useInfiniteQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useUserId } from "@/hooks/useSession";

export type PostInfiniteCommentsPage = Pick<
	PostPageData,
	"id" | "comments" | "pagination"
>;
type PostCommentsData = InfiniteData<
	PostInfiniteCommentsPage,
	{ currentPage: number }
>;

export const postInfiniteCommentsQueryKey = (
	postId: number,
	userId: number | undefined,
) => ["post", postId, "comments", "infinite", userId] as const;

export function syncPostCommentsFirstPage(
	client: QueryClient,
	queryKey: ReturnType<typeof postInfiniteCommentsQueryKey>,
	page: PostInfiniteCommentsPage,
) {
	client.setQueryData<PostCommentsData>(queryKey, (prev) => {
		if (!prev) return;
		return {
			...prev,
			pages: prev.pages.map((existing) =>
				existing.pagination.currentPage === 1 ? page : existing,
			),
		};
	});
}

export function usePostInfiniteCommentsQuery({
	postId,
	initialPage,
}: {
	postId: number;
	initialPage: PostInfiniteCommentsPage;
}) {
	const client = useQueryClient();
	const userId = useUserId();
	const queryKey = postInfiniteCommentsQueryKey(postId, userId);

	async function fetchPage(currentPage: number, signal: AbortSignal) {
		const { id, comments, pagination } = await getPost(
			postId,
			currentPage,
			signal,
		);
		return { id, comments, pagination };
	}

	const query = useInfiniteQuery({
		enabled: Boolean(postId),
		queryKey,
		queryFn: ({ pageParam, signal }) =>
			fetchPage(pageParam.currentPage, signal),
		initialPageParam: { currentPage: 1 },
		initialData: {
			pages: [initialPage],
			pageParams: [{ currentPage: 1 }],
		},
		refetchOnMount: (query) => query.state.data?.pages[0] !== initialPage,
		getNextPageParam: (lastPage, _, lastPageParam) =>
			lastPage.pagination.hasNext
				? { currentPage: lastPageParam.currentPage + 1 }
				: undefined,
	});

	async function refreshLastPage() {
		const cached = client.getQueryData<PostCommentsData>(queryKey);
		const lastPage = cached?.pages.at(-1);
		const pageNumber = cached?.pageParams.at(-1)?.currentPage;
		if (!lastPage || !pageNumber)
			return client.invalidateQueries({ queryKey, exact: true });

		const requestPage = (currentPage: number) =>
			client.query({
				queryKey: [...queryKey, "refresh", currentPage],
				queryFn: ({ signal }) => fetchPage(currentPage, signal),
				gcTime: 0,
			});

		const page = await requestPage(pageNumber);
		const updated = client.setQueryData<PostCommentsData>(queryKey, (prev) => {
			if (!prev || prev.pages.at(-1) !== lastPage) return;
			return { ...prev, pages: [...prev.pages.slice(0, -1), page] };
		});

		// shortcut: follow one new page; add jump-to-latest if multi-page catch-up is needed.
		if (!updated || lastPage.pagination.hasNext || !page.pagination.hasNext)
			return;

		const nextPage = await requestPage(pageNumber + 1);
		client.setQueryData<PostCommentsData>(queryKey, (prev) => {
			if (
				!prev ||
				prev.pages.at(-1) !== updated.pages.at(-1) ||
				prev.pageParams.at(-1)?.currentPage !== pageNumber ||
				nextPage.pagination.currentPage !== pageNumber + 1
			)
				return;
			return {
				pages: [...prev.pages, nextPage],
				pageParams: [...prev.pageParams, { currentPage: pageNumber + 1 }],
			};
		});
	}

	return { query, refreshLastPage };
}
