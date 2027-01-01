import { cn } from "cnfast";
import type { SerializedEditorState } from "lexical";
import { NodeContext } from "./context";
import { NodeRenderer } from "./node";

export const Renderer = ({
	state,
	size = "base",
	textClassName,
}: {
	state: SerializedEditorState;
	size?: "base" | "lg";
	textClassName?: string;
}) => {
	return (
		<NodeContext.Provider
			value={{
				size,
				textClassName: cn(
					"font-normal text-foreground",
					size === "lg" ? "text-base leading-[26px]" : "text-[15px] leading-6",
					textClassName,
				),
			}}
		>
			<NodeRenderer node={state.root} />
		</NodeContext.Provider>
	);
};
