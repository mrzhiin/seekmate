import Constants from "expo-constants";
import {
	type ComponentType,
	memo,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import { StyleSheet, View } from "react-native";
import { ErrorFallback } from "@/components/errorFallback";
import { Spinner } from "@/components/spinner";
import {
	Image,
	type ImageError,
	type LoadedImage,
} from "@/components/ui/image";
import { config } from "@/lib/config";
import { Sentry } from "@/lib/sentry";
import type { ExtractFromPredicate, isImageNode } from "../types";

class InvalidImageUrlError extends Error {
	constructor() {
		super("Invalid image URL");
		this.name = "InvalidImageUrlError";
	}
}

let webViewUserAgentPromise: Promise<string | null> | undefined;

const normalizeImageUrl = (src: string) => {
	const value = src.trim();

	if (!value) return undefined;

	const baseUrl = /^[a-z][a-z\d+.-]*:/i.test(value)
		? undefined
		: config.siteUrl;

	let url: URL;
	try {
		url = new URL(value, baseUrl);
	} catch {
		return undefined;
	}

	if (url.protocol !== "http:" && url.protocol !== "https:") {
		return undefined;
	}

	return url.toString();
};

const useRendererImageRequestSource = (url?: string) => {
	const [userAgent, setUserAgent] = useState<string | null>();

	useEffect(() => {
		let cancelled = false;
		setUserAgent(undefined);
		if (!url) return;

		const load = async () => {
			try {
				webViewUserAgentPromise ??= Constants.getWebViewUserAgentAsync();
				const value = await webViewUserAgentPromise;

				if (!cancelled) {
					setUserAgent(value);
				}
			} catch {
				if (!cancelled) {
					setUserAgent(null);
				}
			}
		};

		load();

		return () => {
			cancelled = true;
		};
	}, [url]);

	return useMemo(() => {
		if (!url) {
			return {
				error: new InvalidImageUrlError(),
				source: undefined,
			};
		}

		if (userAgent === undefined) {
			return {
				error: undefined,
				source: undefined,
			};
		}

		return {
			error: undefined,
			source: {
				uri: url,
				headers: {
					Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
					Referer: config.siteUrl,
					...(userAgent ? { "User-Agent": userAgent } : {}),
				},
			},
		};
	}, [url, userAgent]);
};

export type ImagePreviewProps = {
	altText: string;
	children: ReactNode;
	image?: LoadedImage;
	onError: (error: Error) => void;
};

export type ImageRendererProps = { node: ExtractFromPredicate<isImageNode> };

const RendererImageView = memo(
	({
		altText,
		Preview,
		source,
	}: {
		altText: string;
		Preview: ComponentType<ImagePreviewProps>;
		source: NonNullable<
			ReturnType<typeof useRendererImageRequestSource>["source"]
		>;
	}) => {
		const [image, setImage] = useState<LoadedImage>();
		const [error, setError] = useState<Error>();

		const handleImageError = useCallback((error: Error) => {
			const imageError = error as ImageError;

			Sentry.withScope((scope) => {
				scope.setTag("renderer", "image");
				scope.setContext("image", {
					stage: imageError.imageContext?.stage,
					fileExists: imageError.imageContext?.fileExists,
					fileSize: imageError.imageContext?.fileSize,
				});
				Sentry.captureException(new Error("Image loading failed"));
			});

			setError(error);
		}, []);

		if (error) {
			return <ErrorFallback />;
		}

		const aspect = image ? (image.width ?? 1) / (image.height ?? 1) : undefined;

		return (
			<Preview altText={altText} image={image} onError={handleImageError}>
				{!image && <Spinner />}
				<View
					className="self-center overflow-hidden rounded-lg border-border"
					style={{
						opacity: image ? 1 : 0,
						width: image ? "100%" : 1,
						height: image ? undefined : 1,
						maxWidth: image && Math.min(image.width, 720),
						borderWidth: StyleSheet.hairlineWidth,
					}}
				>
					<Image
						onImageError={handleImageError}
						onImageLoad={setImage}
						source={source}
						style={{ width: "100%", aspectRatio: aspect }}
					/>
				</View>
			</Preview>
		);
	},
);

export const RendererImage = memo(
	({
		node,
		Preview,
	}: ImageRendererProps & { Preview: ComponentType<ImagePreviewProps> }) => {
		const src = useMemo(() => normalizeImageUrl(node.src), [node.src]);
		const { source, error } = useRendererImageRequestSource(src);

		if (error) {
			return <ErrorFallback />;
		}

		if (!source) {
			return <Spinner />;
		}

		return (
			<RendererImageView
				key={source.uri}
				altText={node.altText}
				Preview={Preview}
				source={source}
			/>
		);
	},
);
