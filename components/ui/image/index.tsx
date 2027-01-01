import {
	type ComponentProps,
	memo,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ImageSourcePropType } from "react-native";
import {
	type NativeNitroImage,
	NitroImage,
	type NitroImageProps,
	type Image as NitroLoadedImage,
	useImage,
} from "react-native-nitro-image";
import { useStore } from "zustand";
import { userStore } from "@/store/userStore";
import { type CachedImage, invalidateCache } from "./cache";
import {
	clearDiskCache,
	createImageRequestKey,
	type RemoteSource,
	requestImage,
} from "./download";

export type LoadedImage = NitroLoadedImage;

export type ImageErrorContext = {
	stage: "download" | "useImage";
	fileExists?: boolean;
	fileSize?: number;
};

export type ImageError = Error & {
	imageContext?: ImageErrorContext;
};

export type ImageProps = Omit<
	ComponentProps<typeof NativeNitroImage>,
	"image"
> & {
	source?: ImageSourcePropType | string;
	onImageError?: (error: Error) => void;
	onImageLoad?: (image: NitroLoadedImage) => void;
};

const createImageError = (
	error: unknown,
	imageContext: ImageErrorContext,
): ImageError =>
	Object.assign(error instanceof Error ? error : new Error(String(error)), {
		imageContext,
	});

const normalizeSource = (source: ImageProps["source"]) => {
	if (typeof source === "number") return source;
	if (!source) return;
	const value = typeof source === "string" ? { uri: source } : source;
	if (!("uri" in value)) return;
	const uri = value.uri?.trim();
	if (uri) return { ...value, uri };
};

const useCachedImageSource = (
	source: ImageProps["source"],
	onError?: (error: Error) => void,
) => {
	const userId = useStore(userStore, (s) => s.id);
	const normalized = useMemo(() => normalizeSource(source), [source]);
	const remote =
		normalized &&
		typeof normalized === "object" &&
		/^https?:\/\//i.test(normalized.uri)
			? normalized
			: undefined;
	const key = useMemo(
		() => remote && createImageRequestKey(remote, userId),
		[remote, userId],
	);
	const sourceRef = useRef<RemoteSource | undefined>(remote);
	sourceRef.current = remote;
	const onErrorRef = useRef(onError);
	onErrorRef.current = onError;
	const [cached, setCached] = useState<{ key: string; entry: CachedImage }>();
	useEffect(() => {
		setCached(undefined);
		if (!key || !sourceRef.current) return;
		const request = requestImage(sourceRef.current, key, userId);
		let active = true;
		request.promise.then(
			(entry) => {
				if (active) setCached({ key, entry });
			},
			(error) => {
				if (active)
					onErrorRef.current?.(createImageError(error, { stage: "download" }));
			},
		);
		return () => {
			active = false;
			request.release();
		};
	}, [key, userId]);

	if (key) {
		if (cached?.key !== key) return;
		return { image: { url: cached.entry.file.uri }, cache: cached.entry };
	}
	if (typeof normalized === "number") return { image: normalized };
	if (!normalized) return;
	const { uri } = normalized;
	return { image: /^file:\/\//i.test(uri) ? { url: uri } : { filePath: uri } };
};

const LoadedNitroImage = ({
	imageSource,
	cache,
	onError,
	onLoad,
	props,
}: {
	imageSource: NitroImageProps["image"];
	cache?: CachedImage;
	onError?: (error: Error) => void;
	onLoad?: (image: NitroLoadedImage) => void;
	props: Omit<ImageProps, "onImageError" | "onImageLoad" | "source">;
}) => {
	const { image, error } = useImage(imageSource);
	useEffect(() => {
		if (image) onLoad?.(image);
	}, [image, onLoad]);
	useEffect(() => {
		if (!error) return;
		const context: ImageErrorContext = { stage: "useImage" };
		if (cache) {
			context.fileSize = cache.size;
			context.fileExists = invalidateCache(cache);
		}
		onError?.(createImageError(error, context));
	}, [error, cache, onError]);
	if (!image) return null;
	return <NitroImage {...props} image={image} />;
};

const ImageComponent = memo(
	({ onImageError, onImageLoad, source, ...props }: ImageProps) => {
		const resolved = useCachedImageSource(source, onImageError);
		if (!resolved) return null;
		const { image, cache } = resolved;
		if (!onImageLoad && !onImageError)
			return <NitroImage {...props} image={image} />;
		return (
			<LoadedNitroImage
				key={cache?.file.uri}
				imageSource={image}
				cache={cache}
				onError={onImageError}
				onLoad={onImageLoad}
				props={props}
			/>
		);
	},
);

export const Image = Object.assign(ImageComponent, { clearDiskCache });
