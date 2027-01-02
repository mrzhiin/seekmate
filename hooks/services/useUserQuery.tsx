import { getUser } from "@seekmate/native";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import PQueue from "p-queue";

const queue = new PQueue({
	concurrency: 2,
	intervalCap: 2,
	interval: 1000,
	carryoverIntervalCount: true,
});
const CACHE_TIME_MS = 1000 * 60 * 60 * 12;

export const useUserSuspenseQuery = (uid: number) =>
	useSuspenseQuery({
		queryKey: ["api/account/getInfo/", uid],
		queryFn: ({ signal }) => getUser(uid, signal),
	});

export const useRashUserQuery = (uid: number, enabled = true) =>
	useQuery({
		enabled,
		staleTime: CACHE_TIME_MS,
		gcTime: CACHE_TIME_MS,
		meta: { persist: true },
		queryKey: ["rash", "api/account/getInfo/", uid],
		queryFn: ({ signal }) => queue.add(() => getUser(uid, signal), { signal }),
	});
