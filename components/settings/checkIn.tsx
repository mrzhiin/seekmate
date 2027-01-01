import IconDice from "@tabler/icons-react-native/IconDice";
import IconDice5Filled from "@tabler/icons-react-native/IconDice5Filled";
import IconDiceFilled from "@tabler/icons-react-native/IconDiceFilled";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Icon } from "@/components/ui/icon";
import { appStore, CheckInType } from "@/store/appStore";
import { TrueSheetMenu } from "../trueSheet";
import { Item } from "./Item";

export const CheckIn = () => {
	const trueSheetMenuRef = useRef<TrueSheetMenu>(null);
	const checkInType = useStore(appStore, (s) => s.checkInType);
	const update = useStore(appStore, (s) => s.update);
	const { t } = useTranslation();

	const isRandom = checkInType === CheckInType.Random;

	return (
		<>
			<Item
				icon={IconDice}
				label={t("settings.checkIn.label")}
				subLabel={
					isRandom ? t("settings.checkIn.random") : t("settings.checkIn.fixed")
				}
				right={
					<Icon
						as={isRandom ? IconDiceFilled : IconDice5Filled}
						size={24}
						className="text-secondary-foreground"
					/>
				}
				onPress={() => {
					trueSheetMenuRef.current?.present();
				}}
			/>
			<TrueSheetMenu
				ref={trueSheetMenuRef}
				menus={[
					{
						key: CheckInType.Fixed,
						label: t("settings.checkIn.fixed"),
						onPress: () => {
							update({ checkInType: CheckInType.Fixed });
							trueSheetMenuRef.current?.dismiss();
						},
					},
					{
						key: CheckInType.Random,
						label: t("settings.checkIn.random"),
						onPress: () => {
							update({ checkInType: CheckInType.Random });
							trueSheetMenuRef.current?.dismiss();
						},
					},
				]}
			/>
		</>
	);
};
