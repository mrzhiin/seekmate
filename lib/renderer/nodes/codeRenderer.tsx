import { memo } from "react";
import { Platform, ScrollView, Text } from "react-native";
import { codeText } from "../layout";
import type { ExtractFromPredicate, isCodeNode } from "../types";

export const codeFont = {
	fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
};

export const CodeRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isCodeNode> }) => (
		<ScrollView horizontal className="rounded-xl bg-secondary">
			<Text
				className="p-3.5 text-sm leading-[22px] text-foreground"
				style={codeFont}
				selectable
			>
				{codeText(node.children)}
			</Text>
		</ScrollView>
	),
);
