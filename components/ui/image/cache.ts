import * as Crypto from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import {
	IMAGE_CACHE_MAX_AGE,
	IMAGE_CACHE_MAX_SIZE,
	IMAGE_CACHE_WRITE_GRACE,
	selectImageCacheEvictions,
} from "@/lib/imageCachePolicy";
import { Sentry } from "@/lib/sentry";

const TEMPORARY_FILE_MAX_AGE = 60 * 60 * 1000;
const IMAGE_CACHE_CLEANUP_INTERVAL = 30 * 60 * 1000;
const imageCacheDirectory = new Directory(Paths.cache, "images-cache");
const recentImageCacheReads = new Map<string, number>();
let estimatedBytes = 0;
let lastCleanup = 0;
let cleanup: Promise<void> | undefined;
let cleanupTimer: ReturnType<typeof setTimeout> | undefined;

export const createCacheFile = async (key: string, url: string) => {
	const hash = await Crypto.digestStringAsync(
		Crypto.CryptoDigestAlgorithm.SHA256,
		key,
	);
	const directory = new Directory(imageCacheDirectory, hash.slice(0, 2));
	// Reserve .download for temporary files.
	const extension =
		new URL(url).pathname.match(/\.[a-zA-Z0-9]{1,7}$/)?.[0] ?? ".img";
	return new File(directory, `${hash}${extension}`);
};

export type CachedImage = {
	file: File;
	modificationTime: number | null;
	size: number;
};

export const readCache = (file: File): CachedImage | undefined => {
	if (!file.exists) return;
	const { size, modificationTime } = file;
	if (
		size <= 0 ||
		Date.now() - (modificationTime ?? 0) >= IMAGE_CACHE_MAX_AGE
	) {
		deleteFileIfExists(file);
		return;
	}
	recentImageCacheReads.set(file.uri, Date.now());
	if (Date.now() - lastCleanup >= IMAGE_CACHE_CLEANUP_INTERVAL) startCleanup();
	return { file, size, modificationTime };
};

export const invalidateCache = ({
	file,
	modificationTime,
	size,
}: CachedImage) => {
	try {
		if (!file.exists) return false;
		// Another view may have already replaced the broken file.
		if (file.modificationTime === modificationTime && file.size === size) {
			file.delete();
			recentImageCacheReads.delete(file.uri);
		}
		return true;
	} catch {
		// A failed eviction must not hide the decode error.
	}
};

export const writeCache = async (
	file: File,
	download: (temporary: File) => Promise<void>,
) => {
	const directory = file.parentDirectory;
	if (!directory.exists)
		directory.create({ intermediates: true, idempotent: true });
	const temporary = new File(directory, `${Crypto.randomUUID()}.download`);
	try {
		await download(temporary);
		if (!temporary.exists || temporary.size <= 0)
			throw new Error("Empty image download");
		await temporary.move(file);
	} catch (error) {
		deleteFileIfExists(temporary);
		throw error;
	}
	const cached = readCache(file);
	if (!cached) throw new Error("Invalid image cache file");
	estimatedBytes += cached.size;
	scheduleEviction();
	return cached;
};

const deleteFileIfExists = (file: File) => {
	try {
		if (file.exists) file.delete();
	} catch {
		// Cache cleanup must not affect image rendering.
	}
};

const scheduleEviction = () => {
	if (estimatedBytes <= IMAGE_CACHE_MAX_SIZE || cleanupTimer) return;
	cleanupTimer = setTimeout(() => {
		cleanupTimer = undefined;
		startCleanup();
	}, IMAGE_CACHE_WRITE_GRACE);
};

const startCleanup = () => {
	if (cleanup) return;
	lastCleanup = Date.now();
	cleanup = cleanupImageCache()
		.catch((error) => {
			Sentry.withScope((scope) => {
				scope.setTag("cache", "image");
				Sentry.captureException(error);
			});
		})
		.finally(() => {
			cleanup = undefined;
		});
};

const cleanupImageCache = async () => {
	if (!imageCacheDirectory.exists) return;
	const now = Date.now();
	for (const [uri, readAt] of recentImageCacheReads) {
		if (now - readAt >= IMAGE_CACHE_WRITE_GRACE)
			recentImageCacheReads.delete(uri);
	}
	const files: {
		file: File;
		size: number;
		modificationTime: number;
		lastAccessTime?: number;
	}[] = [];
	for (const directory of imageCacheDirectory.list()) {
		if (!(directory instanceof Directory) || !directory.exists) continue;
		for (const entry of directory.list()) {
			if (!(entry instanceof File) || !entry.exists) continue;
			const modificationTime = entry.modificationTime ?? 0;
			if (entry.name.endsWith(".download")) {
				if (now - modificationTime >= TEMPORARY_FILE_MAX_AGE)
					deleteFileIfExists(entry);
			} else {
				files.push({
					file: entry,
					size: entry.size,
					modificationTime,
					lastAccessTime: recentImageCacheReads.get(entry.uri),
				});
			}
		}
		// Yield between buckets rather than blocking the UI for the entire scan.
		await new Promise((resolve) => setTimeout(resolve, 0));
	}
	estimatedBytes = files.reduce((sum, entry) => sum + entry.size, 0);
	for (const entry of selectImageCacheEvictions(files, now)) {
		if (
			Date.now() - (recentImageCacheReads.get(entry.file.uri) ?? 0) >=
			IMAGE_CACHE_WRITE_GRACE
		) {
			deleteFileIfExists(entry.file);
			estimatedBytes -= entry.size;
		}
	}
	if (estimatedBytes > IMAGE_CACHE_MAX_SIZE && recentImageCacheReads.size)
		scheduleEviction();
};

export const clearCacheFiles = async () => {
	await cleanup;
	clearTimeout(cleanupTimer);
	cleanupTimer = undefined;
	recentImageCacheReads.clear();
	if (imageCacheDirectory.exists) imageCacheDirectory.delete();
	lastCleanup = 0;
	estimatedBytes = 0;
};
