import IconExternalLink from "@tabler/icons-react-native/IconExternalLink";
import { Linking } from "react-native";
import { Icon } from "@/components/ui/icon";
import { Item, type ItemProps } from "./Item";

export const Link = ({
	icon,
	label,
	subLabel,
	uri,
}: Pick<ItemProps, "icon" | "label" | "subLabel"> & {
	uri: string;
}) => {
	return (
		<Item
			icon={icon}
			label={label}
			subLabel={subLabel}
			right={
				<Icon
					as={IconExternalLink}
					size={24}
					className="text-secondary-foreground"
				/>
			}
			onPress={() => {
				Linking.openURL(uri);
			}}
		/>
	);
};
