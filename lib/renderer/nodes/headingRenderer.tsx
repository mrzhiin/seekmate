import { memo, useContext } from "react";
import { Text } from "react-native";
import { twMerge } from "tailwind-merge";
import { NodeContext } from "../context";
import { useRenderNodeChildren } from "../node";
import type { ExtractFromPredicate, isHeadingNode } from "../types";

const headingStyles = {
	lg: {
		h1: "text-xl leading-7 font-bold",
		h2: "text-lg leading-[26px] font-bold",
		h3: "text-[17px] leading-[25px] font-semibold",
		h4: "text-base leading-6 font-semibold",
		h5: "text-base leading-6 font-semibold",
		h6: "text-[15px] leading-[23px] font-semibold text-secondary-foreground",
	},
	base: {
		h1: "text-lg leading-[26px] font-bold",
		h2: "text-[17px] leading-[25px] font-bold",
		h3: "text-base leading-6 font-semibold",
		h4: "text-[15px] leading-6 font-semibold",
		h5: "text-[15px] leading-6 font-semibold",
		h6: "text-[15px] leading-6 font-semibold text-secondary-foreground",
	},
};

export const HeadingRenderer = memo(
	({ node }: { node: ExtractFromPredicate<isHeadingNode> }) => {
		const context = useContext(NodeContext);
		const textClassName = twMerge(
			context.textClassName,
			headingStyles[context.size][node.tag],
		);

		return (
			<NodeContext.Provider value={{ ...context, textClassName }}>
				<Text accessibilityRole="header" className={textClassName} selectable>
					{useRenderNodeChildren(node.children)}
				</Text>
			</NodeContext.Provider>
		);
	},
);
