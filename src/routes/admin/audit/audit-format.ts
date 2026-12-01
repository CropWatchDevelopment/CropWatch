import type { AuditRowChangeDto } from '#lib/api/api.dtos.ts';

/** A stored value as one line of text (objects as JSON, missing as an em dash). */
export function formatAuditValue(value: unknown): string {
	if (value === null || value === undefined) return '—';
	if (typeof value === 'string') return value;
	return JSON.stringify(value);
}

export interface FieldChange {
	column: string;
	before: unknown;
	after: unknown;
}

/** The columns a row change touched: changed ones for an update, every one for an add or remove. */
export function fieldChanges(change: AuditRowChangeDto): FieldChange[] {
	const before = change.old_values ?? {};
	const after = change.new_values ?? {};
	const columns =
		change.op === 'UPDATE'
			? (change.changed_columns ?? Object.keys(after))
			: Object.keys(change.op === 'INSERT' ? after : before);
	return columns.map((column) => ({ column, before: before[column], after: after[column] }));
}

export interface TableSummary {
	table: string;
	added: number;
	changed: number;
	removed: number;
}

/**
 * Net effect per table. Report and rule saves delete and re-insert their child
 * rows, so "alert points: 2 removed, 0 added" is what tells a reader they went.
 */
export function summarizeRowChanges(changes: AuditRowChangeDto[]): TableSummary[] {
	const byTable = new Map<string, TableSummary>();
	for (const change of changes) {
		const summary = byTable.get(change.table_name) ?? {
			table: change.table_name,
			added: 0,
			changed: 0,
			removed: 0
		};
		if (change.op === 'INSERT') summary.added += 1;
		else if (change.op === 'UPDATE') summary.changed += 1;
		else summary.removed += 1;
		byTable.set(change.table_name, summary);
	}
	return [...byTable.values()].sort((a, b) => a.table.localeCompare(b.table));
}
