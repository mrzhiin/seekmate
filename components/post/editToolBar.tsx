import type { Icon as TablerIcon } from "@tabler/icons-react-native";
import IconArrowBackUp from "@tabler/icons-react-native/IconArrowBackUp";
import IconArrowForwardUp from "@tabler/icons-react-native/IconArrowForwardUp";
import IconBold from "@tabler/icons-react-native/IconBold";
import IconH2 from "@tabler/icons-react-native/IconH2";
import IconH3 from "@tabler/icons-react-native/IconH3";
import IconItalic from "@tabler/icons-react-native/IconItalic";
import IconList from "@tabler/icons-react-native/IconList";
import IconPhoto from "@tabler/icons-react-native/IconPhoto";
import IconPilcrow from "@tabler/icons-react-native/IconPilcrow";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/ui/icon";
import { useCSSVariableString } from "@/hooks/useStyle";
import type { HeadingLevel } from "../editor";
import { Pressable } from "../pressable";

type EditToolBarProps = {
	onUndoPress?: () => void;
	onRedoPress?: () => void;
	onHeadingPress?: (h: HeadingLevel) => void;
	onParagraphPress?: () => void;
	onBoldPress?: () => void;
	onItalicPress?: () => void;
	onBulletedListPress?: () => void;
	onImagePress?: () => void;
};

const ToolbarButton = ({
	icon,
	label,
	onPress,
}: {
	icon: TablerIcon;
	label: string;
	onPress?: () => void;
}) => (
	<Pressable
		accessibilityLabel={label}
		accessibilityRole="button"
		className="rounded-full justify-center items-center h-10 w-10"
		hitSlop={4}
		onPress={onPress}
	>
		<Icon as={icon} size={20} className="text-primary" />
	</Pressable>
);

export const EditToolBar = ({
	onUndoPress,
	onRedoPress,
	onHeadingPress,
	onParagraphPress,
	onBoldPress,
	onItalicPress,
	onBulletedListPress,
	onImagePress,
}: EditToolBarProps) => {
	const { t } = useTranslation();
	const boxShadowColor = useCSSVariableString("--color-border");
	const linearColor = useCSSVariableString("--color-background");
	const insets = useSafeAreaInsets();

	return (
		<View
			style={{
				paddingBottom: insets.bottom,
			}}
		>
			<LinearGradient
				colors={["transparent", linearColor ?? "transparent"]}
				start={{ x: 0.5, y: 0 }}
				end={{ x: 0.5, y: 1 }}
				style={StyleSheet.absoluteFill}
			/>
			<View className="flex-row justify-between mx-2 mt-1 mb-2">
				<View
					className="bg-secondary flex-row items-center rounded-4xl border border-background overflow-hidden"
					style={{
						boxShadow: [
							{
								offsetX: 0,
								offsetY: 0,
								blurRadius: 4,
								color: boxShadowColor,
							},
						],
					}}
				>
					<ToolbarButton
						icon={IconH2}
						label={t("post.editor.toolbar.heading2")}
						onPress={() => {
							onHeadingPress?.("h2");
						}}
					/>
					<ToolbarButton
						icon={IconH3}
						label={t("post.editor.toolbar.heading3")}
						onPress={() => {
							onHeadingPress?.("h3");
						}}
					/>
					<ToolbarButton
						icon={IconPilcrow}
						label={t("post.editor.toolbar.paragraph")}
						onPress={onParagraphPress}
					/>
					<ToolbarButton
						icon={IconBold}
						label={t("post.editor.toolbar.bold")}
						onPress={onBoldPress}
					/>
					<ToolbarButton
						icon={IconItalic}
						label={t("post.editor.toolbar.italic")}
						onPress={onItalicPress}
					/>
					<ToolbarButton
						icon={IconList}
						label={t("post.editor.toolbar.bulletedList")}
						onPress={onBulletedListPress}
					/>
					<ToolbarButton
						icon={IconPhoto}
						label="Image"
						onPress={onImagePress}
					/>
				</View>
				<View
					className="bg-secondary flex-row items-center rounded-4xl border border-background overflow-hidden"
					style={{
						boxShadow: [
							{
								offsetX: 0,
								offsetY: 0,
								blurRadius: 4,
								color: boxShadowColor,
							},
						],
					}}
				>
					<ToolbarButton
						icon={IconArrowBackUp}
						label={t("post.editor.toolbar.undo")}
						onPress={onUndoPress}
					/>
					<ToolbarButton
						icon={IconArrowForwardUp}
						label={t("post.editor.toolbar.redo")}
						onPress={onRedoPress}
					/>
				</View>
			</View>
		</View>
	);
};
