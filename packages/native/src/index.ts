import { NitroModules } from "react-native-nitro-modules";
import type { NativeSession, SeekMate } from "./SeekMate.nitro";

export type {
	Attendance,
	Author,
	Category,
	Comment,
	Interactions,
	NotificationCount,
	PageData,
	Pagination,
	Post,
	PostPageData,
	User,
} from "./SeekMate.nitro";

export type Session =
	| { status: "authenticated"; userId: number }
	| { status: "mismatch"; userId: number }
	| { status: "guest" }
	| { status: "unknown"; cleanupFailed?: true };

export interface GetPostsParams {
	currentPage: number;
	sortBy?: "replyTime" | "postTime";
	category?: string;
}

function createRequest() {
	return NitroModules.createHybridObject<SeekMate>("SeekMate");
}

function identity({ status, userId, cleanupFailed }: NativeSession): Session {
	if (status === "unknown")
		return cleanupFailed ? { status, cleanupFailed } : { status };
	if (status === "guest") return { status };
	if (userId === undefined) throw new Error("Missing native session user ID");
	return { status, userId };
}

let reader: SeekMate | undefined;
let cached: { native: NativeSession; snapshot: Session } | undefined;

export function getSession(): Session {
	reader ??= createRequest();
	const current = reader.session();
	// The native generation guards requests, but is not part of the public snapshot.
	if (
		cached?.native.status === current.status &&
		cached.native.userId === current.userId &&
		cached.native.cleanupFailed === current.cleanupFailed
	)
		return cached.snapshot;

	const snapshot = Object.freeze(identity(current));
	cached = { native: current, snapshot };
	return snapshot;
}

const listeners = new Set<(session: Session) => void>();
// Reading a new snapshot before the Promise settles must not consume its notification.
let lastPublished: Session | undefined;

export function onSessionChange(listener: (session: Session) => void) {
	if (!listeners.size) lastPublished = getSession();
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

function publish() {
	if (!listeners.size) return;
	const current = getSession();
	if (lastPublished === current) return;
	lastPublished = current;
	for (const listener of listeners) {
		try {
			listener(current);
		} catch {
			console.error("Session listener failed");
		}
	}
}

function checkGeneration(request: SeekMate, generation: number) {
	if (request.session().generation !== generation) {
		throw Object.assign(new Error("Session changed"), { name: "AbortError" });
	}
}

let signingOut: Promise<void> | undefined;

export async function verifySession(expectedUserId?: number): Promise<Session> {
	if (signingOut) await signingOut;
	const request = createRequest();
	let result: NativeSession;
	try {
		result = await request.verifySession(expectedUserId);
	} finally {
		publish();
	}
	checkGeneration(request, result.generation);
	return identity(result);
}

export function signOut(): Promise<void> {
	if (signingOut) return signingOut;
	const request = createRequest();
	signingOut = request.signOut().finally(() => {
		signingOut = undefined;
		publish();
	});
	return signingOut;
}

async function request<T>(
	signal: AbortSignal | undefined,
	run: (request: SeekMate, session: NativeSession) => Promise<T>,
): Promise<T> {
	signal?.throwIfAborted();
	if (signingOut)
		throw Object.assign(new Error("Signing out"), { name: "AbortError" });
	const request = createRequest();
	const session = request.session();
	const cancel = () => request.cancel();
	signal?.addEventListener("abort", cancel, { once: true });
	try {
		return await run(request, session);
	} finally {
		signal?.removeEventListener("abort", cancel);
		publish();
		signal?.throwIfAborted();
		checkGeneration(request, session.generation);
	}
}

export function getPosts(
	{ currentPage, sortBy = "postTime", category = "" }: GetPostsParams,
	signal?: AbortSignal,
) {
	return request(signal, (r) => r.getPosts(currentPage, sortBy, category));
}

export function searchPosts(
	keyword: string,
	page: number,
	signal?: AbortSignal,
) {
	return request(signal, (r) => r.searchPosts(keyword, page));
}

export function getPost(postId: number, page: number, signal?: AbortSignal) {
	return request(signal, (r) => r.getPost(postId, page));
}

export function getUser(uid: number, signal?: AbortSignal) {
	return request(signal, (r) => r.getUser(uid));
}

export function getCategories(signal?: AbortSignal) {
	return request(signal, (r) => r.getCategories());
}

export function getUnreadCount(signal?: AbortSignal) {
	return request(signal, (r) => r.getUnreadCount());
}

export function getAttendance(signal?: AbortSignal) {
	return request(signal, (r) => r.getAttendance());
}

function write(
	signal: AbortSignal | undefined,
	run: (r: SeekMate, generation: number) => Promise<void>,
) {
	return request(signal, async (r, session) => {
		if (session.status !== "authenticated" || session.cleanupFailed)
			throw new Error("Authentication required");
		try {
			await run(r, session.generation);
		} catch (error) {
			if (error instanceof Error) {
				if (error.message === "Timeout")
					throw Object.assign(error, { code: "TIMEOUT" });
				if (error.message === "Network error")
					throw Object.assign(error, { code: "NETWORK" });
				if (error.message.startsWith("Site verification:"))
					throw Object.assign(error, { code: "VERIFICATION" });
			}
			throw error;
		}
	});
}

let checkingIn: number | undefined;

export function checkIn(random: boolean, signal?: AbortSignal) {
	return write(signal, async (r, generation) => {
		// Manual and automatic check-in compete for the same daily reward.
		if (checkingIn === generation)
			throw Object.assign(new Error("Check-in in progress"), {
				name: "AbortError",
			});
		checkingIn = generation;
		try {
			await r.checkIn(random);
		} finally {
			if (checkingIn === generation) checkingIn = undefined;
		}
	});
}

export function setCollection(
	postId: number,
	action: "add" | "remove",
	signal?: AbortSignal,
) {
	return write(signal, (r) => r.setCollection(postId, action));
}

export async function upvote(commentId: number, signal?: AbortSignal) {
	try {
		await write(signal, (r) => r.upvote(commentId));
	} catch (error) {
		if (!(error instanceof Error) || error.name === "AbortError") throw error;
		const detail =
			/^(?:(UPVOTE_SELF|UPVOTE_QUOTA|UPVOTE_AUTH): )?(HTTP error|Business error|Invalid API response|Site verification): HTTP (\d{3})(?:, status (-?\d+))?$/.exec(
				error.message,
			);
		const code =
			detail?.[1] ??
			(error.message === "Authentication required" ? "UPVOTE_AUTH" : undefined);
		if (code) Object.assign(error, { code });
		if (typeof __DEV__ !== "undefined" && __DEV__) {
			// Never log an unrecognized exception, server message or comment ID.
			const transport = /^(Timeout|Network error)$/.exec(error.message)?.[1];
			const reason = code ?? detail?.[2] ?? transport ?? "unknown";
			console.info(
				`[SeekMate/upvote] ${reason} HTTP=${detail?.[3] ?? "-"} status=${detail?.[4] ?? "-"}`,
			);
		}
		throw error;
	}
}

export function appreciate(commentId: number, signal?: AbortSignal) {
	return write(signal, (r) => r.appreciate(commentId));
}

export function blockMember(name: string, signal?: AbortSignal) {
	return write(signal, (r) => r.blockMember(name));
}

export function createComment(
	input: { postId: number; content: string },
	signal?: AbortSignal,
) {
	return write(signal, (r) => r.createComment(input.postId, input.content));
}

export function createPost(
	input: { title: string; content: string; category: string; rank: number },
	signal?: AbortSignal,
) {
	return write(signal, (r) =>
		r.createPost(input.title, input.content, input.category, input.rank),
	);
}
