import { useNavigation } from "@react-navigation/native";
import IconUser from "@tabler/icons-react-native/IconUser";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { useUserId } from "@/hooks/useSession";
import { signOutUserSession } from "@/lib/auth/session";
import { ScreenName } from "@/stack/screenName";
import { Avatar } from "../avatar";
import { Item } from "./Item";

export const User = () => {
	const userId = useUserId();
	const navigation = useNavigation();
	const { t } = useTranslation();

	const logout = () => {
		signOutUserSession().catch(() => {
			// TODO : add confirm
			// SessionGate owns cleanup retries after this screen unmounts.
		});
	};

	if (userId) {
		return (
			<Item
				icon={IconUser}
				label={t("settings.user.logout")}
				subLabel={t("settings.user.logoutDescription")}
				right={<Avatar uid={userId} size={48} />}
				onPress={() => {
					Alert.alert(t("settings.user.confirmLogout"), "", [
						{
							text: t("common.cancel"),
							style: "cancel",
						},
						{
							text: t("common.confirm"),
							style: "destructive",
							onPress: logout,
						},
					]);
				}}
			/>
		);
	}

	return (
		<Item
			icon={IconUser}
			label={t("settings.user.signIn")}
			subLabel={t("settings.user.signInDescription")}
			onPress={() => {
				navigation.navigate(ScreenName.Authenticate);
			}}
		/>
	);
};
