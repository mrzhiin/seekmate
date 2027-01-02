import { getPost } from "@seekmate/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import {
	postInfiniteCommentsQueryKey,
	syncPostCommentsFirstPage,
} from "@/hooks/services/usePostInfiniteCommentsQuery";
import { useUserId } from "@/hooks/useSession";
import { getUserId } from "@/lib/auth/session";

export const usePostOriginalQueryKey = ({ postId }: { postId: number }) => {
	const userId = useUserId();
	return useMemo(() => {
		return ["post", postId, "original", userId];
	}, [postId, userId]);
};

export const usePostOriginalQuery = ({ postId }: { postId: number }) => {
	const queryKey = usePostOriginalQueryKey({ postId });
	const queryClient = useQueryClient();
	const userId = useUserId();
	const result = useQuery({
		enabled: Boolean(postId),
		queryKey,
		queryFn: async ({ signal }) => {
			const postPageJSONData = await getPost(postId, 1, signal);
			if (!signal.aborted && getUserId() === userId) {
				syncPostCommentsFirstPage(
					queryClient,
					postInfiniteCommentsQueryKey(postId, userId),
					postPageJSONData,
				);
			}
			return postPageJSONData;
		},
	});

	return result;
};
