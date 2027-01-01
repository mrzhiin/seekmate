import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import Module, { createRequire } from "node:module";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import {
	IMAGE_CACHE_MAX_AGE,
	IMAGE_CACHE_MAX_SIZE,
	IMAGE_CACHE_WRITE_GRACE,
	selectImageCacheEvictions,
} from "@/lib/imageCachePolicy";

// Run the real queue and cache with native downloads and files in memory.
const require = createRequire(import.meta.url);
const files = new Map<string, number>();
const calls: {
	uri: string;
	signal: AbortSignal;
	headers: Record<string, string>;
}[] = [];
let userId = 1;
let uaCalls = 0;
let finish: (() => void) | undefined;

class Directory {
	exists = true;
	list() {
		return [];
	}
	delete() {
		files.clear();
	}
}
class File {
	constructor(
		readonly parentDirectory: Directory,
		readonly uri: string,
	) {}
	get exists() {
		return files.has(this.uri);
	}
	get size() {
		return this.exists ? 100 : 0;
	}
	get modificationTime() {
		return files.get(this.uri) ?? null;
	}
	delete() {
		files.delete(this.uri);
	}
	async move(target: File) {
		assert.notEqual(this.uri, target.uri);
		files.set(target.uri, Date.now());
		this.delete();
	}
	static async downloadFileAsync(
		uri: string,
		file: File,
		options: (typeof calls)[number],
	) {
		calls.push({ ...options, uri });
		files.set(file.uri, Date.now());
		if (uri.includes("/slow")) {
			await new Promise<void>((resolve, reject) => {
				finish = resolve;
				options.signal.addEventListener("abort", () =>
					reject(options.signal.reason),
				);
			});
		}
	}
}

const mocks = {
	"expo-file-system": { Directory, File, Paths: { cache: "cache" } },
	"expo-crypto": {
		CryptoDigestAlgorithm: { SHA256: "sha256" },
		randomUUID,
		digestStringAsync: async (algorithm: string, key: string) =>
			createHash(algorithm).update(key).digest("hex"),
	},
	"expo-constants": {
		getWebViewUserAgentAsync: async () => {
			uaCalls++;
			return "UA";
		},
	},
	"react-native-nitro-cookies": { getCookieHeader: async () => "a=1; a=2" },
	"@/lib/auth/sessionCommand": { waitForSessionCleanup: async () => {} },
	"@/store/userStore": { userStore: { getState: () => ({ id: userId }) } },
	"@/lib/sentry": { Sentry: {} },
};
for (const [name, exports] of Object.entries(mocks)) {
	const path = require.resolve(name);
	require.cache[path] = Object.assign(new Module(path), {
		exports,
		loaded: true,
	});
}
const {
	createImageRequestKey,
	requestImage,
	clearDiskCache,
}: typeof import("@/components/ui/image/download") = require("@/components/ui/image/download");
const {
	invalidateCache,
}: typeof import("@/components/ui/image/cache") = require("@/components/ui/image/cache");
const request = (name: string, headers?: Record<string, string>) => {
	const source = { uri: `https://example.org/${name}`, headers };
	return requestImage(source, createImageRequestKey(source, userId), userId);
};

test("a broken cache entry is downloaded again without evicting a newer replacement", async () => {
	const first = await request("photo.download").promise;
	assert.ok(!first.file.uri.endsWith(".download"));
	assert.deepEqual(calls.at(-1)?.headers, {
		Cookie: "a=1; a=2",
		"User-Agent": "UA",
	});
	const before = calls.length;
	invalidateCache(first);
	const retry = await request("photo.download").promise;
	assert.equal(calls.length, before + 1);
	files.set(retry.file.uri, Date.now() + 1);
	invalidateCache(first);
	assert.ok(retry.file.exists);
	assert.equal(uaCalls, 1);
});

test("cache hits bypass four occupied download slots; abandoned work never downloads", async () => {
	await request("cached.png").promise;
	const slow = Array.from({ length: 4 }, (_, i) => request(`slow-${i}`));
	await setImmediate();
	const before = calls.length;
	const queued = request("queued");
	await setImmediate();
	queued.release();
	await assert.rejects(queued.promise);
	assert.ok((await request("cached.png").promise).file.exists);
	for (const item of slow) item.release();
	await Promise.all(slow.map((item) => assert.rejects(item.promise)));
	assert.equal(calls.length, before);
	assert.ok(![...files.keys()].some((name) => name.endsWith(".download")));
});

test("only the final subscriber can cancel a shared download", async () => {
	const a = request("slow-shared");
	const b = request("slow-shared");
	assert.equal(a.promise, b.promise);
	await setImmediate();
	a.release();
	assert.equal(calls.at(-1)?.signal.aborted, false);
	finish?.();
	assert.ok((await b.promise).file.exists);
	b.release();
});

test("clear waits for active writes, and a read during clear cannot return stale data", async () => {
	await request("before-clear").promise;
	const active = request("slow-clear");
	await setImmediate();
	const clearing = clearDiskCache();
	const read = request("before-clear");
	await setImmediate();
	finish?.();
	await active.promise;
	assert.ok(await clearing);
	assert.ok((await read.promise).file.exists);
	assert.equal(calls.filter((c) => c.uri.endsWith("/before-clear")).length, 2);
});

test("explicit headers win and a session change cannot publish an old download", async () => {
	const headers = { cookie: "custom", "USER-AGENT": "custom" };
	const active = request("slow-session", headers);
	await setImmediate();
	assert.deepEqual(calls.at(-1)?.headers, headers);
	userId++;
	finish?.();
	await assert.rejects(active.promise, /session changed/);
	assert.ok(![...files.keys()].some((name) => name.endsWith(".download")));
});

test("eviction respects expiry, the size boundary and active decodes", () => {
	const now = Date.now();
	const expired = { size: 1, modificationTime: now - IMAGE_CACHE_MAX_AGE };
	const full = {
		size: IMAGE_CACHE_MAX_SIZE,
		modificationTime: now - IMAGE_CACHE_WRITE_GRACE,
	};
	const active = { ...expired, lastAccessTime: now };
	assert.deepEqual(selectImageCacheEvictions([expired, full], now), [expired]);
	assert.deepEqual(selectImageCacheEvictions([active, full], now), [full]);
	assert.deepEqual(
		selectImageCacheEvictions([active], now + IMAGE_CACHE_WRITE_GRACE),
		[active],
	);
});
