import type { SerializedLexicalNode } from "lexical";
import { memo, useContext } from "react";
import { View } from "react-native";
import { NodeContext } from "../context";
import { blockSpacing } from "../layout";
import { NodeRenderer } from "../node";

export const RootRenderer = memo(
	({ nodes }: { nodes: SerializedLexicalNode[] }) => {
		const { size } = useContext(NodeContext);

		return (
			<View>
				{nodes.map((node, index) => {
					const marginTop = blockSpacing(
						nodes[index - 1]?.type,
						node.type,
						size,
					);
					const key = index;
					return (
						<View key={key} style={{ marginTop }}>
							<NodeRenderer node={node} />
						</View>
					);
				})}
			</View>
		);
	},
);
