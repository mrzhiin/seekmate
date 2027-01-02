import { Directory, Paths } from "expo-file-system";
import { createMMKV } from "react-native-mmkv";

export const mmkvStorage = createMMKV();

export const StorageKey = {
	ZustandStoreApp: "zustand:store:app",
	ZustandStoreUserData: "zustand:store:user-data",
	ZustandStoreCategories: "zustand:store:categories",
	// 仅用于判断本地数据归属，不能用来恢复登录状态。
	SessionDataOwner: "session:data-owner",
	SearchKeywords: "search:keywords",
	RecentViewedPosts: "mine:recent-viewed-posts",
} as const;

const mmkvCacheStoragePathDirectory = new Directory(Paths.cache, "mmkv");

export const mmkvCacheStorage = createMMKV({
	id: "cache",
	path: mmkvCacheStoragePathDirectory.uri.replace("file://", ""),
});
