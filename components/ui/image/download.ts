import Constants from "expo-constants";
import { File } from "expo-file-system";
import PQueue from "p-queue";
import type { ImageURISource } from "react-native";
import NitroCookies from "react-native-nitro-cookies";
import { waitForSessionCleanup } from "@/lib/auth/sessionCommand";
import { userStore } from "@/store/userStore";
import {
	type CachedImage,
	clearCacheFiles,
	createCacheFile,
	readCache,
	writeCache,
} from "./cache";

export type RemoteSource = ImageURISource & { uri: string };
const queue = new PQueue({ concurrency: 4 });
let clearing: Promise<boolean> | undefined;
let userAgent: Promise<string | null> | undefined;
const requests = new Map<
	string,
	{
		promise: Promise<CachedImage>;
		controller: AbortController;
		subscribers: number;
	}
>();

export const createImageRequestKey = (
	source: RemoteSource,
	userId: number | undefined,
) => {
	const headers = Object.entries(source.headers ?? {}).sort(([a], [b]) =>
		a.localeCompare(b),
	);

	return JSON.stringify({ headers, uri: source.uri, userId });
};

const getHeaders = async (source: RemoteSource) => {
	const headers = { ...source.headers };
	const names = Object.keys(headers).map((name) => name.toLowerCase());
	if (!names.includes("cookie")) {
		const cookie = await NitroCookies.getCookieHeader(source.uri);
		if (cookie) headers.Cookie = cookie;
	}
	if (!names.includes("user-agent")) {
		userAgent ??= Constants.getWebViewUserAgentAsync().catch(() => {
			userAgent = undefined;
			return null;
		});
		const value = await userAgent;
		if (value) headers["User-Agent"] = value;
	}
	return headers;
};

const loadImageFile = async (
	source: RemoteSource,
	key: string,
	userId: number | undefined,
	signal: AbortSignal,
) => {
	const checkSession = () => {
		signal.throwIfAborted();
		if (userStore.getState().id !== userId)
			throw new Error("Image session changed");
	};
	await waitForSessionCleanup();
	checkSession();
	const file = await createCacheFile(key, source.uri);
	if (clearing) await clearing;
	checkSession();
	const cached = readCache(file);
	if (cached) return cached;

	// Once running, let Expo finish cancelling before the queue releases its slot.
	const waiting = new AbortController();
	const cancelWaiting = () => waiting.abort();
	signal.addEventListener("abort", cancelWaiting, { once: true });
	return queue.add(
		async () => {
			signal.removeEventListener("abort", cancelWaiting);
			checkSession();
			const headers = await getHeaders(source);
			checkSession();
			return writeCache(file, async (temporary) => {
				await File.downloadFileAsync(source.uri, temporary, {
					headers,
					signal,
				});
				checkSession();
			});
		},
		{ signal: waiting.signal },
	);
};

export const requestImage = (
	source: RemoteSource,
	key: string,
	userId: number | undefined,
) => {
	let request = requests.get(key);
	if (!request) {
		const controller = new AbortController();
		const promise = loadImageFile(
			source,
			key,
			userId,
			controller.signal,
		).finally(() => {
			if (requests.get(key)?.controller === controller) requests.delete(key);
		});
		request = { promise, controller, subscribers: 0 };
		requests.set(key, request);
	}
	request.subscribers++;
	return {
		promise: request.promise,
		release() {
			if (--request.subscribers === 0 && requests.get(key) === request) {
				requests.delete(key);
				request.controller.abort();
			}
		},
	};
};

const clear = async () => {
	queue.pause();
	try {
		await queue.onPendingZero();
		await clearCacheFiles();
		return true;
	} finally {
		queue.start();
		clearing = undefined;
	}
};

export const clearDiskCache = () => (clearing ??= clear());
