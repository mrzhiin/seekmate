import { fetch } from "expo/fetch";
import type { File } from "expo-file-system";

export async function downloadImage(
	uri: string,
	file: File,
	headers: Record<string, string>,
	signal: AbortSignal,
) {
	const response = await fetch(uri, {
		headers,
		signal,
		credentials: "include",
	});

	if (!response.ok || !response.body)
		throw new Error(`Image HTTP ${response.status}`);

	file.create();
	await response.body.pipeTo(file.writableStream(), { signal });
}
