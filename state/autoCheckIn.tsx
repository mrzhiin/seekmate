import { checkIn } from "@seekmate/native";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { getAttendanceQueryOptions } from "@/hooks/services/useAttendanceQuery";
import { useUserId } from "@/hooks/useSession";
import { getSessionSignal } from "@/lib/auth/session";
import { toast } from "@/lib/toast";
import { isCancelledWrite, showWriteError } from "@/lib/toast/write";
import { queryClient } from "@/state/query";
import { appStore, CheckInType } from "@/store/appStore";

export const AutoCheckIn = () => {
	const userId = useUserId();
	const autoCheckIn = useStore(appStore, (s) => s.autoCheckIn);
	const checkInType = useStore(appStore, (s) => s.checkInType);
	const { t } = useTranslation();

	useEffect(() => {
		const signal = getSessionSignal();
		if (!autoCheckIn || !userId || signal.aborted) return;

		let cancelled = false;
		const options = getAttendanceQueryOptions(userId);

		queryClient
			.query(options)
			.then(async (attendance) => {
				if (attendance !== null || cancelled || signal.aborted) return;
				await checkIn(checkInType === CheckInType.Random, signal);
				if (signal.aborted) return;
				void queryClient.invalidateQueries({ queryKey: options.queryKey });
				if (!cancelled) toast.success(t("mine.attendance.success"));
			})
			.catch((error) => {
				if (!cancelled && !isCancelledWrite(error, signal))
					showWriteError(error, t("mine.attendance.failed"));
			});

		return () => {
			cancelled = true;
		};
	}, [autoCheckIn, userId, checkInType, t]);

	return null;
};
