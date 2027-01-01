import type { Icon } from "@tabler/icons-react-native";
import IconAd2 from "@tabler/icons-react-native/IconAd2";
import IconBeach from "@tabler/icons-react-native/IconBeach";
import IconBrandCodepen from "@tabler/icons-react-native/IconBrandCodepen";
import IconCategory2 from "@tabler/icons-react-native/IconCategory2";
import IconChartDonut2 from "@tabler/icons-react-native/IconChartDonut2";
import IconCode from "@tabler/icons-react-native/IconCode";
import IconCoffee from "@tabler/icons-react-native/IconCoffee";
import IconPalette from "@tabler/icons-react-native/IconPalette";
import IconPlanet from "@tabler/icons-react-native/IconPlanet";
import IconReferenceImage from "@tabler/icons-react-native/IconReferenceImage";
import IconRosetteDiscount from "@tabler/icons-react-native/IconRosetteDiscount";
import IconSpy from "@tabler/icons-react-native/IconSpy";
import IconUsersGroup from "@tabler/icons-react-native/IconUsersGroup";
import IconWallet from "@tabler/icons-react-native/IconWallet";
import { useResolveClassNames } from "uniwind";

const CategorySlugIconMap = new Map<string, Icon | undefined>([
	["daily", IconCoffee],
	["tech", IconBrandCodepen],
	["info", IconPlanet],
	["review", IconChartDonut2],
	["trade", IconWallet],
	["carpool", IconUsersGroup],
	["promotion", IconRosetteDiscount],
	["life", IconBeach],
	["dev", IconCode],
	["photo-share", IconReferenceImage],
	["expose", IconAd2],
	["inside", IconSpy],
	["sandbox", IconPalette],
]);

export const getCategoryIcon = (slug: string) => {
	return CategorySlugIconMap.get(slug) || IconCategory2;
};

export const CategoryIcons = ({
	slug,
	size = 20,
	color,
	className = "text-foreground",
}: {
	slug: string;
	size?: number;
	color?: string;
	className?: string;
}) => {
	const CSIcon = getCategoryIcon(slug);
	const styles = useResolveClassNames(className);

	return <CSIcon size={size} color={color ?? styles.color} strokeWidth={1.7} />;
};
