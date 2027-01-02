import i18n from "@/i18n";
import { longToastOptions, toast } from "@/lib/toast";

export function isCancelledWrite(error: unknown, signal: AbortSignal) {
	return (
		signal.aborted || (error instanceof Error && error.name === "AbortError")
	);
}

export function showWriteError(
	error: unknown,
	fallback: string,
	timeout?: string,
) {
	const code =
		error && typeof error === "object" && "code" in error
			? error.code
			: undefined;

	if (code === "UPVOTE_SELF") {
		toast.error(i18n.t("post.interaction.selfUpvote"));
	} else if (code === "UPVOTE_QUOTA") {
		toast.error(i18n.t("post.interaction.upvoteQuota"), longToastOptions);
	} else if (code === "UPVOTE_AUTH") {
		toast.error(i18n.t("post.interaction.upvoteAuth"));
	} else if (code === "VERIFICATION") {
		toast.error(i18n.t("auth.verificationRequired"), longToastOptions);
	} else if (code === "NETWORK" || (code === "TIMEOUT" && !timeout)) {
		toast.error(i18n.t("common.writeUnknown"), longToastOptions);
	} else {
		toast.error(
			code === "TIMEOUT" && timeout ? timeout : fallback,
			timeout ? longToastOptions : undefined,
		);
	}
}
