import { checkIn } from "@seekmate/native";
import IconAlertCircle from "@tabler/icons-react-native/IconAlertCircle";
import IconCircleCheck from "@tabler/icons-react-native/IconCircleCheck";
import IconClock from "@tabler/icons-react-native/IconClock";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useMineRefreshContext } from "@/components/mine/mineView";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useAttendanceQuery } from "@/hooks/services/useAttendanceQuery";
import { getSessionSignal } from "@/lib/auth/session";
import { toast } from "@/lib/toast";
import { isCancelledWrite, showWriteError } from "@/lib/toast/write";
import { Pressable } from "../pressable";

export const Attendance = () => {
	const { registerRefresh, unregisterRefresh } = useMineRefreshContext();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const { t } = useTranslation();
	const { data, refetch, isLoading, isFetching, isError } =
		useAttendanceQuery();
	const signedInData = data ?? null;
	const isInitialLoading = data === undefined && (isLoading || isFetching);
	const submitting = useRef(false);

	const trigger = async () => {
		const signal = getSessionSignal();

		if (submitting.current || signal.aborted || isFetching) return;
		if (isError) {
			void refetch();
			return;
		}
		if (data !== null) return;

		submitting.current = true;
		setIsSubmitting(true);

		try {
			await checkIn(false, signal);
			if (signal.aborted) return;

			void refetch();
			toast.success(t("mine.attendance.success"));
		} catch (error) {
			if (!isCancelledWrite(error, signal))
				showWriteError(error, t("mine.attendance.failed"));
		} finally {
			submitting.current = false;
			setIsSubmitting(false);
		}
	};

	useEffect(() => {
		const refresh = () => refetch();

		registerRefresh(refresh);
		return () => {
			unregisterRefresh(refresh);
		};
	}, [refetch, registerRefresh, unregisterRefresh]);

	return (
		<Pressable
			className="rounded-xl bg-muted flex-1 p-4"
			onPress={trigger}
			disabled={isSubmitting || isFetching || (!isError && data !== null)}
		>
			<View className="gap-2 items-center">
				{signedInData ? (
					<>
						<View
							className="grow items-center justify-center"
							style={{
								height: 24,
							}}
						>
							<Icon size={24} as={IconCircleCheck} className="text-green-500" />
						</View>
						<Text className="text-base">
							{t("mine.attendance.signedIn", { coins: signedInData.coins })}
						</Text>
					</>
				) : isSubmitting ? (
					<>
						<View
							className="grow items-center justify-center"
							style={{
								height: 24,
							}}
						>
							<Icon
								size={24}
								as={IconClock}
								className="text-secondary-foreground"
							/>
						</View>
						<Text className="text-base">{t("mine.attendance.signingIn")}</Text>
					</>
				) : isInitialLoading ? (
					<>
						<View
							className="grow items-center justify-center"
							style={{
								height: 24,
							}}
						>
							<Icon
								size={24}
								as={IconClock}
								className="text-secondary-foreground"
							/>
						</View>
						<Text className="text-base">{t("mine.attendance.loading")}</Text>
					</>
				) : (
					<>
						<View
							className="grow items-center justify-center"
							style={{
								height: 24,
							}}
						>
							<Icon
								size={24}
								as={IconAlertCircle}
								className="text-secondary-foreground"
							/>
						</View>
						<Text className="text-base">
							{t(isError ? "common.retry" : "mine.attendance.notSignedIn")}
						</Text>
					</>
				)}
			</View>
		</Pressable>
	);
};
