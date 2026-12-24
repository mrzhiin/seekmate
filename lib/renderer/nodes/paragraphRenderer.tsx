import { memo, useContext } from "react";
import { View } from "react-native";
import { NodeContext } from "../context";
import { useRenderNodeChildren } from "../node";
import type { ExtractFromPredicate, isParagraphNode } from "../types";

export const ParagraphRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isParagraphNode> }) => {
		const { size } = useContext(NodeContext);
		return (
			<View className={size === "lg" ? "gap-3" : "gap-2"}>
				{useRenderNodeChildren(node.children)}
			</View>
		);
	},
);
