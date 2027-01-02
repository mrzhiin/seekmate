import { getAttendance } from "@seekmate/native";
import { useQuery } from "@tanstack/react-query";
import { useUserId } from "@/hooks/useSession";

export const getAttendanceQueryOptions = (userId: number | undefined) => ({
	queryKey: ["api/attendance/board?page=1", userId] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) =>
		userId ? getAttendance(signal) : null,
});

export const useAttendanceQuery = () => {
	const userId = useUserId();
	return useQuery({
		...getAttendanceQueryOptions(userId),
		enabled: Boolean(userId),
	});
};
