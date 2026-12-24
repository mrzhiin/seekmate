import { memo, useContext } from "react";
import { Text, View } from "react-native";
import { twMerge } from "tailwind-merge";
import { NodeContext } from "../context";
import { useRenderNodeChildren } from "../node";
import type { ExtractFromPredicate, isListItemNode } from "../types";

export const ListItemRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isListItemNode> }) => {
		const { textClassName, listType } = useContext(NodeContext);
		const nested = node.children[0]?.type === "list";

		return (
			<View className="flex-row gap-2">
				<Text
					className={twMerge(
						textClassName,
						"min-w-5 text-right text-muted-foreground",
					)}
				>
					{!nested && (listType === "bullet" ? "•" : `${node.value}.`)}
				</Text>
				<View className="flex-1 gap-2">
					{useRenderNodeChildren(node.children)}
				</View>
			</View>
		);
	},
);
