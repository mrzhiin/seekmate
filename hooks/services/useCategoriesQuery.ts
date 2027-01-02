import { getCategories } from "@seekmate/native";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useUserId } from "@/hooks/useSession";

const useCategoriesOptions = () => ({
	queryKey: ["api/content/list-categories", useUserId()],
	queryFn: ({ signal }: { signal: AbortSignal }) => getCategories(signal),
});

export const useCategoriesQuery = () => useQuery(useCategoriesOptions());

export const useCategoriesSuspenseQuery = () =>
	useSuspenseQuery(useCategoriesOptions());
