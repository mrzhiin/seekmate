import { type FetchRequestInit, fetch } from "expo/fetch";
import Constants from "expo-constants";
import * as v from "valibot";
import { signOutUserSession, waitForSessionCleanup } from "@/lib/auth/session";
import { ErrorUser401Schema } from "@/lib/auth/validation";
import { config } from "@/lib/config";
import { parseViewerId } from "@/lib/parser/parser";
import { Sentry } from "@/lib/sentry";
import { userStore } from "@/store/userStore";

type Session = ReturnType<typeof userStore.getState>;
let checking: Session | undefined;

async function confirmSession(session: Session) {
	const { id } = session;
	if (!id || session !== userStore.getState() || checking === session) return;
	checking = session;
	try {
		// The site root is not an API request, so a failed check cannot recurse.
		const response = await nsClient("", {
			baseURL: config.siteUrl,
			headers: { "Cache-Control": "no-cache" },
			redirect: "error",
		});
		const viewerId = parseViewerId(await response.text());
		if (
			viewerId === undefined ||
			viewerId === id ||
			session !== userStore.getState() ||
			userStore.getState().id !== id
		)
			return;
	} catch {
		// Network failures, challenge pages and unknown layouts prove nothing.
		return;
	} finally {
		if (checking === session) checking = undefined;
	}
	void signOutUserSession().catch((error: unknown) =>
		Sentry.captureException(error),
	);
}

function checkApiFailure(session: Session, path: string, data: unknown) {
	if (
		v.is(ErrorUser401Schema, data) ||
		((path === "api/notification/unread-count" ||
			path.startsWith("api/attendance/board?")) &&
			v.is(v.object({ success: v.literal(false) }), data))
	) {
		void confirmSession(session);
	}
}

export const nsClient = async (
	path: string,
	{
		baseURL = config.apiBaseUrl,
		...options
	}: FetchRequestInit & {
		baseURL?: string;
	} = {},
) => {
	const session = userStore.getState();
	const userId = session.id;

	await waitForSessionCleanup();

	if (userStore.getState().id !== userId) {
		throw new DOMException("User session changed", "AbortError");
	}

	const headers = new Headers(options.headers);

	if (!headers.has("User-Agent")) {
		const userAgent = await Constants.getWebViewUserAgentAsync();
		if (userAgent) headers.set("User-Agent", userAgent);
	}

	if (userStore.getState().id !== userId) {
		throw new DOMException("User session changed", "AbortError");
	}

	// Keep the timeout active while callers read the response body, not just its headers.
	const timeout = AbortSignal.timeout(30_000);
	const signal = options.signal
		? AbortSignal.any([options.signal, timeout])
		: timeout;

	signal.throwIfAborted();

	const response = await fetch(
		new URL(path, `${baseURL.replace(/\/+$/, "")}/`),
		{ ...options, headers, signal, credentials: "include" },
	);

	if (!response.ok) {
		const data: unknown = await response.json().catch(() => undefined);
		signal.throwIfAborted();
		if (path.startsWith("api/") && userStore.getState().id === userId) {
			checkApiFailure(session, path, data);
		}
		throw new Error(`HTTP ${response.status} ${response.statusText}`);
	}

	signal.throwIfAborted();

	if (userStore.getState().id !== userId) {
		throw new DOMException("User session changed", "AbortError");
	}

	return response;
};

export async function nsJson(
	path: string,
	signal: AbortSignal,
): Promise<unknown> {
	const session = userStore.getState();
	const response = await nsClient(path, { signal });
	const data: unknown = await response.json();
	signal.throwIfAborted();
	checkApiFailure(session, path, data);
	return data;
}

export async function nsPage<T extends { viewerId?: number | null }>(
	path: string,
	signal: AbortSignal | undefined,
	parse: (html: string) => T,
): Promise<T> {
	const session = userStore.getState();
	const response = await nsClient(path, { baseURL: config.siteUrl, signal });
	const html = await response.text();
	signal?.throwIfAborted();
	const page = parse(html);
	if (page.viewerId !== undefined && page.viewerId !== session.id) {
		void confirmSession(session);
	}
	return page;
}
