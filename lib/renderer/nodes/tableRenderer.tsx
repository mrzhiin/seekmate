import { cn } from "cnfast";
import { memo, useContext } from "react";
import { ScrollView, View } from "react-native";
import { NodeContext } from "../context";
import { NodeRenderer } from "../node";
import type { SerializedTableNode } from "../types";

const alignmentClasses = {
	left: "text-left",
	center: "text-center",
	right: "text-right",
};

export const TableRenderer = memo(({ node }: { node: SerializedTableNode }) => {
	const context = useContext(NodeContext);

	return (
		<ScrollView
			horizontal
			nestedScrollEnabled
			contentContainerStyle={{ flexGrow: 1 }}
			showsHorizontalScrollIndicator={false}
		>
			<View role="table" className="grow">
				{node.rows.map((row, rowIndex) => {
					const header = rowIndex === 0;
					const rowKey = rowIndex;
					return (
						<View
							key={rowKey}
							role="row"
							className={cn(
								"flex-row",
								header && "border-b border-border",
								rowIndex > 1 && "border-t border-border/50",
							)}
						>
							{row.map((cell, column) => {
								const cellKey = column;
								const textClassName = cn(
									context.textClassName,
									alignmentClasses[node.alignments[column] ?? "left"],
									header
										? "text-sm leading-5 font-semibold text-secondary-foreground"
										: "tabular-nums",
								);
								return (
									<View
										key={cellKey}
										role={header ? "columnheader" : "cell"}
										className={cn(
											"w-24 grow shrink-0 justify-center px-3",
											column === 0 && "pl-0",
											column === row.length - 1 && "pr-0",
											header ? "min-h-10 py-2" : "min-h-11 py-2.5",
										)}
									>
										<NodeContext.Provider value={{ ...context, textClassName }}>
											<NodeRenderer node={cell} />
										</NodeContext.Provider>
									</View>
								);
							})}
						</View>
					);
				})}
			</View>
		</ScrollView>
	);
});
