import IconLanguage from "@tabler/icons-react-native/IconLanguage";
import { useTranslation } from "react-i18next";
import { Alert, Linking } from "react-native";
import { Item } from "./Item";

export const Locale = () => {
	const { i18n, t } = useTranslation();

	return (
		<Item
			icon={IconLanguage}
			label={t("settings.locale")}
			subLabel={i18n.language.toLocaleUpperCase()}
			onPress={async () => {
				try {
					await Linking.openSettings();
				} catch {
					Alert.alert(t("settings.locale"), t("errorFallback.message"));
				}
			}}
		/>
	);
};
