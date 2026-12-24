import { memo, useContext } from "react";
import { Text as RNText } from "react-native";
import { NodeContext } from "../context";
import type { TextGroup } from "../layout";
import { NodeRenderer } from "../node";

export const TextsRenderer = memo(({ nodes }: { nodes: TextGroup }) => {
	const { textClassName } = useContext(NodeContext);

	return (
		<RNText className={textClassName} selectable>
			{nodes.map((node, index) => {
				const key = `${index}`;
				return <NodeRenderer key={key} node={node} />;
			})}
		</RNText>
	);
});
