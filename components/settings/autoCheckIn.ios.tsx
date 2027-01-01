import { Host, Toggle } from "@expo/ui/swift-ui";
import { labelsHidden } from "@expo/ui/swift-ui/modifiers";
import IconCalendarCheck from "@tabler/icons-react-native/IconCalendarCheck";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { appStore } from "@/store/appStore";
import { Item } from "./Item";

export const AuthCheckIn = () => {
	const autoCheckIn = useStore(appStore, (s) => s.autoCheckIn);
	const update = useStore(appStore, (s) => s.update);
	const { t } = useTranslation();
	const label = t("settings.autoCheckIn.label");

	return (
		<Item
			icon={IconCalendarCheck}
			label={label}
			subLabel={t("settings.autoCheckIn.description")}
			right={
				<Host matchContents>
					<Toggle
						label={label}
						modifiers={[labelsHidden()]}
						isOn={autoCheckIn}
						onIsOnChange={(value) => update({ autoCheckIn: value })}
					/>
				</Host>
			}
			onPress={() => update({ autoCheckIn: !autoCheckIn })}
		/>
	);
};
