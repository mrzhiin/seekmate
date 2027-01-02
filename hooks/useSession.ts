import { useSyncExternalStore } from "react";
import { getSession, onSessionChange } from "@/lib/auth/session";

export function useSession() {
	return useSyncExternalStore(onSessionChange, getSession);
}

export function useUserId() {
	const session = useSession();
	return session.status === "authenticated" ? session.userId : undefined;
}
