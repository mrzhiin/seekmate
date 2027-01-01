type TableAlignment = "left" | "center" | "right" | null;

export type MarkdownTable<Cell = string> = {
	type: "table";
	alignments: TableAlignment[];
	rows: Cell[][];
};

// Bound the expanded grid: a wide header followed by short rows can otherwise exhaust memory.
const MAX_TABLE_CELLS = 2048;

const isRow = (line: string) =>
	line.includes("|") &&
	!/^(?: {4}| {0,3}(?:\t|`{3,}|~{3,}|>|#{1,6}\s|[-*+]\s|\d+[.)]\s|:::))/.test(
		line,
	);

const splitRow = (line: string) => {
	const text = line.trim();
	const cells: string[] = [];
	let start = text.startsWith("|") ? 1 : 0;

	for (let i = start; i < text.length; i++) {
		if (text[i] === "\\") {
			i++;
		} else if (text[i] === "|") {
			cells.push(text.slice(start, i).trim().replaceAll("\\|", "|"));
			start = i + 1;
		}
	}
	if (start === 0) return []; // All pipes were escaped.
	if (start < text.length) {
		cells.push(text.slice(start).trim().replaceAll("\\|", "|"));
	}
	return cells;
};

export const parseMarkdownTable = (
	lines: string[],
	startIndex: number,
): MarkdownTable | null => {
	const divider = lines[startIndex + 1];
	if (
		!divider?.includes("|") ||
		!/^ {0,3}[:|-]/.test(divider) ||
		!isRow(lines[startIndex])
	) {
		return null;
	}

	const markers = splitRow(divider);
	if (!markers.length || markers.some((cell) => !/^:?-+:?$/.test(cell))) {
		return null;
	}
	const header = splitRow(lines[startIndex]);
	if (header.length !== markers.length || header.length > MAX_TABLE_CELLS) {
		return null;
	}

	const alignments = markers.map((marker): TableAlignment => {
		if (marker.endsWith(":"))
			return marker.startsWith(":") ? "center" : "right";
		return marker.startsWith(":") ? "left" : null;
	});
	const rows = [header];
	for (let i = startIndex + 2; i < lines.length && isRow(lines[i]); i++) {
		const cells = splitRow(lines[i]);
		if (!cells.length) break;
		if ((rows.length + 1) * header.length > MAX_TABLE_CELLS) return null;
		rows.push(header.map((_, column) => cells[column] ?? ""));
	}
	return { type: "table", alignments, rows };
};

const alignmentMarkers = { left: ":---", center: ":---:", right: "---:" };

const escapeCell = (cell: string) =>
	cell.replaceAll("|", (_, offset: number) => {
		// Escape literal backslashes before the pipe as well as the pipe itself.
		let start = offset;
		while (cell[start - 1] === "\\") start--;
		return `${cell.slice(start, offset)}\\|`;
	});

export const formatMarkdownTable = (table: MarkdownTable) => {
	const rows = table.rows.map((row) => row.map(escapeCell).join(" | "));
	const divider = table.alignments.map((align) =>
		align ? alignmentMarkers[align] : "---",
	);
	rows.splice(1, 0, divider.join(" | "));
	return rows.map((row) => `| ${row} |`).join("\n");
};
