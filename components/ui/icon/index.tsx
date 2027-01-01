import type { Icon as TablerIcon } from "@tabler/icons-react-native";
import { useResolveClassNames } from "uniwind";

export const Icon = ({
	as: Component,
	size = 24,
	className = "text-foreground",
	strokeWidth = 1.8,
}: {
	as: TablerIcon;
	size?: number;
	className?: string;
	strokeWidth?: number;
}) => {
	const { color, opacity } = useResolveClassNames(className);

	return (
		<Component
			size={size}
			color={color}
			opacity={opacity}
			strokeWidth={strokeWidth}
		/>
	);
};
