import {
	useNavigation,
	usePreventRemove,
	useRoute,
} from "@react-navigation/native";
import { useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator } from "react-native";
import { WebView } from "react-native-webview";
import { ErrorFallback } from "@/components/errorFallback";
import { Spinner } from "@/components/spinner";
import { ScreenName } from "@/stack/screenName";

export type Params =
	| {
			uri?: string;
	  }
	| undefined;

const Screen = () => {
	const sourceUri = useRoute(ScreenName.WebView).params?.uri;
	const navigation = useNavigation(ScreenName.WebView);
	const webViewRef = useRef<WebView<unknown>>(null);

	const [title, setTitle] = useState("");
	const [canGoBack, setCanGoBack] = useState(false);
	const [canGoForward, setCanGoForward] = useState(false);
	const [loading, setLoading] = useState(false);
	const [url, setUrl] = useState("");

	useLayoutEffect(() => {
		navigation.setOptions({
			headerTitle: () => {
				if (!loading) {
					return "";
				}

				return (
					<ActivityIndicator
						color="#1E88E5"
						size={24}
						style={{
							alignSelf: "flex-start",
						}}
					/>
				);
			},
		});
	}, [navigation, loading]);

	usePreventRemove(canGoBack, () => {
		webViewRef.current?.goBack();
	});

	if (!sourceUri) {
		return <ErrorFallback />;
	}

	return (
		<WebView<unknown>
			ref={webViewRef}
			style={{ flex: 1 }}
			source={{
				uri: sourceUri,
			}}
			onNavigationStateChange={(e) => {
				if (e.canGoBack !== canGoBack) {
					setCanGoBack(e.canGoBack);
				}

				if (e.url !== url) {
					setUrl(e.url);
				}

				if (e.canGoForward !== canGoForward) {
					setCanGoForward(e.canGoForward);
				}

				if (e.title !== title) {
					setTitle(e.title);
				}

				if (e.loading !== loading) {
					setLoading(e.loading);
				}
			}}
			renderLoading={() => {
				return <Spinner />;
			}}
			showsHorizontalScrollIndicator={false}
			showsVerticalScrollIndicator={false}
			startInLoadingState
		/>
	);
};

export default Screen;
