import { File } from "expo-file-system";
import { startActivityAsync } from "expo-intent-launcher";
import { memo, useRef } from "react";
import { Pressable } from "react-native";
import {
	type ImagePreviewProps,
	type ImageRendererProps,
	RendererImage,
} from "./imageRenderer.shared";

const ImagePreview = ({
	altText,
	children,
	image,
	onError,
}: ImagePreviewProps) => {
	const isSavingRef = useRef(false);

	return (
		<Pressable
			accessibilityLabel={altText}
			accessibilityRole="imagebutton"
			onPress={async () => {
				if (!image) return;
				if (isSavingRef.current) return;

				try {
					isSavingRef.current = true;

					const path = await image.saveToTemporaryFileAsync("png");
					const file = new File(`file://${path}`);

					if (file.exists && file.contentUri) {
						await startActivityAsync("android.intent.action.VIEW", {
							data: file.contentUri,
							flags: 1,
							type: "image/png",
						});
					}
				} catch (error) {
					onError(error instanceof Error ? error : new Error(String(error)));
				} finally {
					isSavingRef.current = false;
				}
			}}
		>
			{children}
		</Pressable>
	);
};

export const ImageRenderer = memo(({ node }: ImageRendererProps) => (
	<RendererImage node={node} Preview={ImagePreview} />
));
