import { getUnreadCount } from "@seekmate/native";
import { useQuery } from "@tanstack/react-query";
import { useUserId } from "@/hooks/useSession";

export const useNotificationQuery = () => {
	const userId = useUserId();
	return useQuery({
		enabled: Boolean(userId),
		queryKey: ["api/notification/unread-count", userId],
		queryFn: ({ signal }) => getUnreadCount(signal),
	});
};
