import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView } from "react-native";
import { NativeNitroImage } from "react-native-nitro-image";
import {
	type ImagePreviewProps,
	type ImageRendererProps,
	RendererImage,
} from "./imageRenderer.shared";

const ImagePreview = ({ altText, children, image }: ImagePreviewProps) => {
	const { t } = useTranslation();
	const [visible, setVisible] = useState(false);
	const close = () => setVisible(false);

	return (
		<>
			<Pressable
				accessibilityLabel={altText || t("imagePreview.open")}
				accessibilityRole="imagebutton"
				disabled={!image}
				onPress={() => setVisible(true)}
			>
				{children}
			</Pressable>
			{visible && image && (
				<Modal animationType="fade" onRequestClose={close}>
					<ScrollView
						contentContainerStyle={{ flex: 1 }}
						maximumZoomScale={4}
						style={{ backgroundColor: "black" }}
					>
						<Pressable
							accessibilityLabel={t("imagePreview.close")}
							accessibilityRole="button"
							onAccessibilityEscape={close}
							onPress={close}
							style={{ flex: 1 }}
						>
							<NativeNitroImage
								image={image}
								resizeMode="contain"
								style={{ flex: 1 }}
							/>
						</Pressable>
					</ScrollView>
				</Modal>
			)}
		</>
	);
};

export const ImageRenderer = memo(({ node }: ImageRendererProps) => (
	<RendererImage node={node} Preview={ImagePreview} />
));
