export function formatCompactCount(count: number) {
	if (count < 1000) {
		return String(count);
	}

	if (count < 100_000) {
		const value = Math.floor(count / 100) / 10;
		return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)}k`;
	}

	if (count < 1_000_000) {
		return `${Math.floor(count / 1000)}k`;
	}

	const value = Math.floor(count / 100_000) / 10;
	return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)}m`;
}
