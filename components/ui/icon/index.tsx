import type { Icon as TablerIcon } from "@tabler/icons-react-native";
import { useResolveClassNames } from "uniwind";

export const Icon = ({
	as: Component,
	size = 24,
	className = "text-foreground",
}: {
	as: TablerIcon;
	size?: number;
	className?: string;
}) => {
	const { color, opacity } = useResolveClassNames(className);

	return (
		<Component size={size} color={color} opacity={opacity} strokeWidth={1.7} />
	);
};
