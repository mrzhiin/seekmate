import type { ListType } from "@lexical/list";
import { createContext } from "react";

export const NodeContext = createContext<{
	size: "base" | "lg";
	textClassName?: string;
	listType?: ListType;
}>({
	size: "base",
	textClassName: "",
	listType: undefined,
});
