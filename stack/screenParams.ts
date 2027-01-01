import type { NavigatorScreenParams } from "@react-navigation/native";
import type { Params as PostsScreenParams } from "@/app/posts";
import type { Params as PostScreenParams } from "@/app/posts/[id]";
import type { RootTabs, TabParams } from "@/app/tabs";
import type { Params as UserScreenParams } from "@/app/user/[id]";
import type { Params as WebViewScreenParams } from "@/app/webView";
import { ScreenName } from "./screenName";

type SpecificScreenParams = {
	[ScreenName.Tabs]: NavigatorScreenParams<typeof RootTabs> | undefined;
	[ScreenName.WebView]: WebViewScreenParams;
	[ScreenName.Post]: PostScreenParams;
	[ScreenName.Posts]: PostsScreenParams;
	[ScreenName.User]: UserScreenParams;
};

type StackScreenName = Exclude<
	(typeof ScreenName)[keyof typeof ScreenName],
	keyof TabParams
>;

export type ScreenParams = {
	[K in StackScreenName]: K extends keyof SpecificScreenParams
		? SpecificScreenParams[K]
		: undefined;
};
