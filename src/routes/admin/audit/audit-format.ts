import type { AuditEventDto, AuditRowChangeDto } from '#lib/api/api.dtos.ts';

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

export type AuditOperation = 'create' | 'read' | 'update' | 'delete';

/** A database row change as the CRUD operation a reader thinks in. */
export const ROW_CHANGE_OPERATION: Record<AuditRowChangeDto['op'], AuditOperation> = {
	INSERT: 'create',
	UPDATE: 'update',
	DELETE: 'delete'
};

// Words in an action's verb (`org.invite_revoke` → invite, revoke) and the
// operation each one means. The last known word wins: `invite_revoke` is a delete.
const VERB_OPERATION: Record<string, AuditOperation> = {
	create: 'create',
	add: 'create',
	insert: 'create',
	register: 'create',
	claim: 'create',
	upload: 'create',
	read: 'read',
	view: 'read',
	get: 'read',
	list: 'read',
	download: 'read',
	export: 'read',
	update: 'update',
	edit: 'update',
	rename: 'update',
	change: 'update',
	set: 'update',
	replace: 'update',
	start: 'update',
	pause: 'update',
	upgrade: 'update',
	accept: 'update',
	decline: 'update',
	suspend: 'update',
	reinstate: 'update',
	resend: 'update',
	regenerate: 'update',
	delete: 'delete',
	remove: 'delete',
	revoke: 'delete',
	unregister: 'delete',
	unlink: 'delete',
	purge: 'delete'
};

const METHOD_OPERATION: Record<string, AuditOperation> = {
	GET: 'read',
	PUT: 'update',
	PATCH: 'update',
	DELETE: 'delete'
};

/**
 * The CRUD operation behind an action, from its verb, else its HTTP method.
 * Null when neither says (a login, a POST that is not a create).
 */
export function eventOperation(
	event: Pick<AuditEventDto, 'action' | 'http_method'>
): AuditOperation | null {
	const verb = event.action.slice(event.action.lastIndexOf('.') + 1);
	const words = verb.split('_').reverse();
	for (const word of words) {
		const operation = VERB_OPERATION[word];
		if (operation) return operation;
	}
	return METHOD_OPERATION[event.http_method?.toUpperCase() ?? ''] ?? null;
}

/** A row's primary key as text: `8` for `{ id: 8 }`, `dev_eui=…, id=3` for a composite key. */
export function formatRowKey(rowKey: Record<string, unknown> | null): string {
	const entries = Object.entries(rowKey ?? {});
	if (entries.length === 0) return '—';
	if (entries.length === 1) return formatAuditValue(entries[0][1]);
	return entries.map(([column, value]) => `${column}=${formatAuditValue(value)}`).join(', ');
}

/** The first block of a request id: enough to tell requests apart at a glance. */
export function shortRequestId(requestId: string): string {
	return requestId.split('-')[0] || requestId;
}

/** How many changed columns a row shows before the rest fold away. */
export const VISIBLE_FIELD_COUNT = 4;
