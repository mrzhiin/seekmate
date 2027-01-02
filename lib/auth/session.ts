import {
	getSession,
	onSessionChange,
	type Session,
	signOut,
	verifySession,
} from "@seekmate/native";
import { asyncStoragePersister, queryClient } from "@/lib/query";
import { mmkvStorage, StorageKey } from "@/lib/storage";
import { clearViewedPosts } from "@/lib/userData/viewedPosts";
import { userDataStore } from "@/store/userDataStore";

export { getSession, onSessionChange, type Session, verifySession };

export function getUserId() {
	const session = getSession();
	return session.status === "authenticated" ? session.userId : undefined;
}

let tasks = new AbortController();
export const getSessionSignal = () => tasks.signal;

export function stopSessionTasks() {
	tasks.abort();
	queryClient.cancelQueries();
}

let cleanup: Promise<void> | undefined;

async function clearSessionData() {
	mmkvStorage.remove(StorageKey.SessionDataOwner);
	queryClient.clear();
	clearViewedPosts();
	userDataStore.getState().reset();
	await asyncStoragePersister.removeClient();
}

export async function prepareSession(session: Session) {
	if (session.status !== "authenticated" && session.status !== "guest") return;

	const owner = session.status === "guest" ? "guest" : String(session.userId);

	if (cleanup) await cleanup;
	if (getSession() !== session)
		throw new DOMException("Session changed", "AbortError");
	if (mmkvStorage.getString(StorageKey.SessionDataOwner) !== owner)
		await clearSessionData();
	if (getSession() !== session)
		throw new DOMException("Session changed", "AbortError");

	mmkvStorage.set(StorageKey.SessionDataOwner, owner);

	if (tasks.signal.aborted) tasks = new AbortController();
}

export async function waitForSessionCleanup() {
	await cleanup;

	getSessionSignal().throwIfAborted();

	const session = getSession();

	if (session.status === "unknown" || session.status === "mismatch") {
		throw new Error("Session not ready");
	}
}

export async function signInUserSession(signal: AbortSignal) {
	await waitForSessionCleanup();
	signal.throwIfAborted();

	const before = getSession();
	stopSessionTasks();

	try {
		const result = await verifySession();
		if (result.status !== "authenticated")
			throw new Error("Login not confirmed");
	} finally {
		if (getSession() === before && !cleanup) tasks = new AbortController();
	}
}

export function signOutUserSession() {
	if (cleanup) return cleanup;

	stopSessionTasks();

	cleanup = Promise.allSettled([signOut(), clearSessionData()])
		.then((results) => {
			for (const result of results) {
				if (result.status === "rejected") throw result.reason;
			}
			mmkvStorage.set(StorageKey.SessionDataOwner, "guest");
			tasks = new AbortController();
		})
		.finally(() => {
			cleanup = undefined;
		});

	return cleanup;
}
