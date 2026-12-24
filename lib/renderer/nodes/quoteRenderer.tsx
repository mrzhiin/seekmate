import { memo, useContext } from "react";
import { View } from "react-native";
import { twMerge } from "tailwind-merge";
import { NodeContext } from "../context";
import { useRenderNodeChildren } from "../node";
import type { ExtractFromPredicate, isQuoteNode } from "../types";

export const QuoteRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isQuoteNode> }) => {
		const context = useContext(NodeContext);
		const textClassName = twMerge(
			context.textClassName,
			"text-[15px] leading-6 text-secondary-foreground dark:text-muted-foreground",
		);

		return (
			<NodeContext.Provider value={{ ...context, textClassName }}>
				<View className="gap-2 rounded-r-lg border-l-[3px] border-border bg-muted px-3.5 py-2.5">
					{useRenderNodeChildren(node.children)}
				</View>
			</NodeContext.Provider>
		);
	},
);
