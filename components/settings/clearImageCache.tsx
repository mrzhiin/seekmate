import IconPhoto from "@tabler/icons-react-native/IconPhoto";
import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { Image as UIImage } from "@/components/ui/image";
import { toast } from "@/lib/toast";
import { Item } from "./Item";

export const ClearImageCache = () => {
	const [isClearing, setIsClearing] = useState(false);
	const { t } = useTranslation();

	const clearImageCache = async () => {
		if (isClearing) {
			return;
		}

		setIsClearing(true);

		try {
			const results = await Promise.allSettled([
				UIImage.clearDiskCache(),
				Image.clearMemoryCache(),
				Image.clearDiskCache(),
			]);

			if (
				results.every(
					(result) => result.status === "fulfilled" && result.value === true,
				)
			) {
				toast.success(t("settings.clearImageCache.success"));
				return;
			} else {
				toast.warning(t("settings.clearImageCache.partial"));
			}
		} catch {
			toast.error(t("settings.clearImageCache.failed"));
		} finally {
			setIsClearing(false);
		}
	};

	const handlePressClearImageCache = () => {
		if (isClearing) {
			return;
		}

		Alert.alert(
			t("settings.clearImageCache.title"),
			t("settings.clearImageCache.message"),
			[
				{
					text: t("common.cancel"),
					style: "cancel",
				},
				{
					text: t("common.confirm"),
					style: "destructive",
					onPress: clearImageCache,
				},
			],
		);
	};

	return (
		<Item
			icon={IconPhoto}
			label={t("settings.clearImageCache.label")}
			subLabel={t("settings.clearImageCache.description")}
			onPress={handlePressClearImageCache}
		/>
	);
};
